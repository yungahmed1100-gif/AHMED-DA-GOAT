import { createDustLayer } from './dustLayer';
import { createFigureLayer } from './figureLayer';
import { createProgram, createTarget, deleteTarget, type Program, type Target } from './gl';
import { createLetterLayer } from './letterLayer';
import { createPasses } from './passes';
import { FRONT } from './pose';
import type { FigurePose, Lights, Rect } from './scene';
import { COPY_FRAGMENT, QUAD_VERTEX } from './shaders/common';
import { LETTERS_FRAGMENT } from './shaders/letters';
import { WALL_FRAGMENT } from './shaders/wall';

const PIXEL_BUDGET = 5_200_000;
const MAX_PIXEL_RATIO = 2;
/** How far round the letters the wall looks for their shadow, as a share of the longer side. */
const SHADOW_REACH = 0.28;
/** How far the shadow of the headline reaches on the figure. */
const LETTER_SHADOW_PX = 40;
const NO_FIGURE: Rect = { x: 0, y: 0, width: 0, height: 1 };

/**
 * Puts the layers together. The wall and the figure are heavy, so each is drawn into a picture of its
 * own and only when something changed; a frame is then little more than laying them on each other.
 */
export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!context) throw new Error('WebGL is not available');
  const gl: WebGLRenderingContext = context;
  const passes = createPasses(gl);
  const programs = {
    wall: createProgram(gl, QUAD_VERTEX, WALL_FRAGMENT),
    letters: createProgram(gl, QUAD_VERTEX, LETTERS_FRAGMENT),
    copy: createProgram(gl, QUAD_VERTEX, COPY_FRAGMENT),
  };
  const letters = createLetterLayer(gl, passes);
  const figure = createFigureLayer(gl, passes);
  const dust = createDustLayer(gl, passes);
  let size = { width: 1, height: 1, ratio: 1 };
  let wall: Target | null = null;
  let detail = 1;

  function resize(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO, Math.sqrt(PIXEL_BUDGET / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    size = { width, height, ratio: canvas.width / width };
    fitWall();
  }

  function fitWall() {
    const [width, height] = [canvas.width, canvas.height].map((side) => Math.round(side * detail));
    if (wall?.width === width && wall.height === height) return;
    deleteTarget(gl, wall);
    wall = createTarget(gl, width, height);
  }

  /** Share of the full resolution the wall and the figure are drawn at. Reports whether both have to be drawn again. */
  function setDetail(next: number): boolean {
    if (next === detail) return false;
    detail = next;
    fitWall();
    return true;
  }

  function setSize(program: Program, ratio: number) {
    gl.uniform2f(program.uniform('size'), size.width, size.height);
    gl.uniform1f(program.uniform('ratio'), ratio);
  }

  const setRect = (program: Program, name: string, { x, y, width, height }: Rect) => gl.uniform4f(program.uniform(name), x, y, width, height);

  /** With `onlyLetters`, the part of the wall that the headline cannot reach stays as it is. */
  function drawWall(lights: Lights, pose: FigurePose | null, onlyLetters = false) {
    if (!wall) return;
    const { wall: program } = programs;
    const outline = figure.outline(FRONT);
    const area = letters.area();
    const reach = SHADOW_REACH * Math.max(size.width, size.height);
    const ratio = wall.width / size.width;
    passes.aim(wall, wall.width, wall.height);
    gl.disable(gl.BLEND);
    gl.useProgram(program.handle);
    setSize(program, ratio);
    if (area) {
      gl.uniform4f(program.uniform('glyphBox'), area.left - reach, area.top - reach, area.right + reach, area.bottom + reach);
      gl.uniform4f(program.uniform('maskArea'), area.left, area.top, area.right - area.left, area.bottom - area.top);
    } else {
      gl.uniform4f(program.uniform('glyphBox'), 1, 1, 0, 0);
    }
    setRect(program, 'figureRect', outline && pose ? pose.rect : NO_FIGURE);
    gl.uniform1f(program.uniform('figureFade'), Math.min(pose?.fade ?? 1, 0.995));
    passes.bindTexture(program, 'sharpMask', 0, letters.sharp);
    passes.bindTexture(program, 'softMask', 1, letters.soft());
    passes.bindTexture(program, 'figureMask', 2, outline ?? letters.sharp);
    passes.setLights(program, lights);
    gl.uniform2fv(program.uniform('start[0]'), lights.start.flat());
    if (onlyLetters && area) {
      const [left, bottom] = [area.left - reach, size.height - area.bottom - reach].map((edge) => Math.floor(Math.max(edge, 0) * ratio));
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(left, bottom, Math.ceil((area.right + reach) * ratio) - left, Math.ceil((size.height - area.top + reach) * ratio) - bottom);
    }
    passes.drawQuad(program);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** The headline again, in front of the figure. */
  function drawLettersOver(picture: { texture: WebGLTexture; area: Rect }) {
    const area = letters.area();
    if (!wall || !area) return;
    const { letters: program } = programs;
    gl.useProgram(program.handle);
    setSize(program, size.ratio);
    gl.uniform4f(program.uniform('maskArea'), area.left, area.top, area.right - area.left, area.bottom - area.top);
    setRect(program, 'figureRect', picture.area);
    passes.bindTexture(program, 'wall', 0, wall.texture);
    passes.bindTexture(program, 'sharpMask', 1, letters.sharp);
    passes.bindTexture(program, 'figure', 2, picture.texture);
    const [left, top, right, bottom] = [area.left, area.top, area.right + LETTER_SHADOW_PX, area.bottom + LETTER_SHADOW_PX].map((edge) => edge * size.ratio);
    gl.viewport(Math.floor(left), Math.floor(canvas.height - bottom), Math.ceil(right - left), Math.ceil(bottom - top));
    passes.drawQuad(program);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /** The cheap part of every frame: the cached wall, the cached figure, the headline over it, then live dust. */
  function present(lights: Lights, dustTime: number | null) {
    if (!wall) return;
    const { copy } = programs;
    passes.aim(null, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(copy.handle);
    passes.bindTexture(copy, 'image', 0, wall.texture);
    passes.drawQuad(copy);
    gl.enable(gl.BLEND);
    const picture = figure.picture();
    if (picture) {
      const { x, y, width, height } = picture.area;
      const { ratio } = size;
      gl.viewport(Math.round(x * ratio), Math.round(canvas.height - (y + height) * ratio), Math.round(width * ratio), Math.round(height * ratio));
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      passes.bindTexture(copy, 'image', 0, picture.texture);
      passes.drawQuad(copy);
      gl.viewport(0, 0, canvas.width, canvas.height);
      drawLettersOver(picture);
    }
    if (dustTime !== null) dust.draw(lights, dustTime, size);
  }

  return {
    gl,
    resize,
    setDetail,
    setLetters: letters.set,
    setFigure: figure.setFigure,
    drawWall,
    drawFigure: (lights: Lights, pose: FigurePose) => figure.draw(lights, pose, size.ratio * detail),
    present,
    destroy() {
      deleteTarget(gl, wall);
      [letters, figure, dust, passes].forEach((part) => part.destroy());
      Object.values(programs).forEach(({ handle }) => gl.deleteProgram(handle));
    },
  };
}

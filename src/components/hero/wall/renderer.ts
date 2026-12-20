import { deleteFigure, type Figure, type FigureView } from './figure';
import { FIXTURE_COUNT, BLUR_FRAGMENT, COPY_FRAGMENT, DUST_FRAGMENT, DUST_VERTEX, FIGURE_DEPTH_FRAGMENT, FIGURE_FRAGMENT, FIGURE_VERTEX, LETTERS_FRAGMENT, QUAD_VERTEX, WALL_FRAGMENT } from './shaders';
import { createProgram, createTarget, createTexture, deleteTarget, type Program, type Target } from './gl';
import type { Box, GlyphMask } from './glyphMask';
import type { Vec3 } from './fixtures';
import { FRONT, sharesFor, type Pose } from './pose';
import { VALUES_PER_POINT } from './shape';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One entry per fixture, flattened for uniform arrays. */
export interface Lights {
  a: readonly Vec3[];
  b: readonly Vec3[];
  aim: readonly Vec3[];
  wash: readonly Vec3[];
  tube: readonly Vec3[];
  /** Overall level, 0 to about 1. */
  glow: number;
}

export interface FigurePose {
  rect: Rect;
  /** Where the head is looking. */
  look: Pose;
  /** Where the figure starts to dissolve, as a share of its height. 1 keeps it whole. */
  fade: number;
}

const DUST_COUNT = 320;
const PIXEL_BUDGET = 2_400_000;
const FIGURE_PIXEL_BUDGET = 2_600_000;
const FIGURE_SUPERSAMPLE = 1.5;
const MAX_PIXEL_RATIO = 2;
const BLUR_STEP_PX = 0.3;
const SHADOW_REACH = 0.28;
/** How far the shadow of the headline reaches on the figure. */
const LETTER_SHADOW_PX = 40;
const FIGURE_BAR_REACH = 250;
const NO_LETTERS: Box = { left: 1, top: 1, right: 0, bottom: 0 };

export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!context) throw new Error('WebGL is not available');
  const gl: WebGLRenderingContext = context;

  const programs = {
    wall: createProgram(gl, QUAD_VERTEX, WALL_FRAGMENT),
    blur: createProgram(gl, QUAD_VERTEX, BLUR_FRAGMENT),
    copy: createProgram(gl, QUAD_VERTEX, COPY_FRAGMENT),
    figure: createProgram(gl, FIGURE_VERTEX, FIGURE_FRAGMENT),
    figureDepth: createProgram(gl, FIGURE_VERTEX, FIGURE_DEPTH_FRAGMENT),
    letters: createProgram(gl, QUAD_VERTEX, LETTERS_FRAGMENT),
    dust: createProgram(gl, DUST_VERTEX, DUST_FRAGMENT),
  };
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const dust = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dust);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: DUST_COUNT * 4 }, () => Math.random()), gl.STATIC_DRAW);
  const sharpMask = createTexture(gl);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));

  let size = { width: 1, height: 1, ratio: 1 };
  let wall: Target | null = null;
  let softMask: Target | null = null;
  let halfMask: Target | null = null;
  let maskArea: Box = { left: 0, top: 0, right: 1, bottom: 1 };
  let figureTarget: Target | null = null;
  let figureArea: Rect | null = null;
  let figure: Figure | null = null;
  let glyphBox = NO_LETTERS;

  function bindTexture(program: Program, name: string, unit: number, texture: WebGLTexture | null) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(program.uniform(name), unit);
  }

  function setLights(program: Program, lights: Lights) {
    (['a', 'b', 'aim', 'wash', 'tube'] as const).forEach((key) => {
      const name = { a: 'barA', b: 'barB', aim: 'aim', wash: 'wash', tube: 'tube' }[key];
      const location = program.uniform(`${name}[0]`);
      if (location) gl.uniform3fv(location, lights[key].slice(0, FIXTURE_COUNT).flat());
    });
  }

  function drawQuad(program: Program) {
    const corner = program.attribute('corner');
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(corner);
  }

  function aim(target: Target | null, width: number, height: number) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null);
    gl.viewport(0, 0, width, height);
  }

  function resize(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO, Math.sqrt(PIXEL_BUDGET / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    size = { width, height, ratio: canvas.width / width };
    deleteTarget(gl, wall);
    wall = createTarget(gl, canvas.width, canvas.height);
  }

  /** Takes a new picture of the headline. While it decodes this runs up to 20 times a second, so nothing is made anew. */
  function setLetters(mask: GlyphMask | null) {
    if (!mask) {
      glyphBox = NO_LETTERS;
      return;
    }
    const { width, height } = mask.canvas;
    const { left, top, right, bottom } = mask.area;
    gl.bindTexture(gl.TEXTURE_2D, sharpMask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (softMask?.width === width && softMask.height === height) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, mask.canvas);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, mask.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    if (softMask?.width !== width || softMask.height !== height) {
      [softMask, halfMask].forEach((target) => deleteTarget(gl, target));
      softMask = createTarget(gl, width, height);
      halfMask = createTarget(gl, width, height);
    }
    const { blur } = programs;
    gl.disable(gl.BLEND);
    gl.useProgram(blur.handle);
    aim(halfMask, width, height);
    bindTexture(blur, 'image', 0, sharpMask);
    gl.uniform2f(blur.uniform('stride'), BLUR_STEP_PX / (right - left), 0);
    drawQuad(blur);
    aim(softMask, width, height);
    bindTexture(blur, 'image', 0, halfMask?.texture ?? sharpMask);
    gl.uniform2f(blur.uniform('stride'), 0, BLUR_STEP_PX / (bottom - top));
    drawQuad(blur);

    const spread = SHADOW_REACH * Math.max(size.width, size.height);
    maskArea = mask.area;
    glyphBox = { left: left - spread, top: top - spread, right: right + spread, bottom: bottom + spread };
  }

  function drawWall(lights: Lights, pose: FigurePose | null) {
    const { wall: program } = programs;
    aim(wall, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(program.handle);
    gl.uniform2f(program.uniform('size'), size.width, size.height);
    gl.uniform1f(program.uniform('ratio'), size.ratio);
    gl.uniform4f(program.uniform('glyphBox'), glyphBox.left, glyphBox.top, glyphBox.right, glyphBox.bottom);
    gl.uniform4f(program.uniform('maskArea'), maskArea.left, maskArea.top, maskArea.right - maskArea.left, maskArea.bottom - maskArea.top);
    const rect = figure && pose ? pose.rect : { x: 0, y: 0, width: 0, height: 1 };
    gl.uniform4f(program.uniform('figureRect'), rect.x, rect.y, rect.width, rect.height);
    gl.uniform1f(program.uniform('figureFade'), Math.min(pose?.fade ?? 1, 0.995));
    bindTexture(program, 'sharpMask', 0, sharpMask);
    bindTexture(program, 'softMask', 1, softMask?.texture ?? sharpMask);
    bindTexture(program, 'figureMask', 2, figure?.views[FRONT]?.color ?? sharpMask);
    setLights(program, lights);
    drawQuad(program);
  }

  function prepareFigureTarget({ rect }: FigurePose) {
    const scale = Math.min(size.ratio * FIGURE_SUPERSAMPLE, Math.sqrt(FIGURE_PIXEL_BUDGET / (rect.width * rect.height)));
    const [width, height] = [Math.round(rect.width * scale), Math.round(rect.height * scale)];
    if (figureTarget?.width === width && figureTarget.height === height) return;
    deleteTarget(gl, figureTarget);
    figureTarget = createTarget(gl, width, height, { hasDepth: true });
  }

  function drawFigure(lights: Lights, pose: FigurePose) {
    if (!figure) return;
    const { views, triangles, triangleCount } = figure;
    prepareFigureTarget(pose);
    if (!figureTarget) return;
    figureArea = pose.rect;
    const { figure: program, figureDepth } = programs;
    const turn = [(pose.look.yaw * Math.PI) / 180, (pose.look.pitch * Math.PI) / 180] as const;
    aim(figureTarget, figureTarget.width, figureTarget.height);
    gl.enable(gl.CULL_FACE);      // where a view is bent over itself, its folded part faces away
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(figureDepth.handle);
    gl.uniform2f(figureDepth.uniform('turn'), ...turn);
    gl.useProgram(program.handle);
    gl.uniform4f(program.uniform('rect'), pose.rect.x, pose.rect.y, pose.rect.width, pose.rect.height);
    gl.uniform2f(program.uniform('turn'), ...turn);
    gl.uniform1f(program.uniform('fade'), Math.min(pose.fade, 0.995));
    gl.uniform1f(program.uniform('reach'), FIGURE_BAR_REACH * (pose.rect.height / 700));
    gl.uniform1f(program.uniform('glow'), lights.glow * 0.05);
    setLights(program, lights);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
    for (const { view, weight } of sharesFor(pose.look, (index) => Boolean(views[index]))) {
      const loaded = views[view];
      if (!loaded) continue;
      // The views add up to one picture, so within a view every spot may be drawn only once: nearest first.
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      gl.colorMask(false, false, false, false);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 2);
      gl.useProgram(figureDepth.handle);
      bindTexture(figureDepth, 'color', 0, loaded.color);
      drawView(figureDepth, loaded, triangleCount);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.colorMask(true, true, true, true);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.useProgram(program.handle);
      bindTexture(program, 'color', 0, loaded.color);
      bindTexture(program, 'light', 1, loaded.light);
      gl.uniform1f(program.uniform('weight'), weight);
      drawView(program, loaded, triangleCount);
    }
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
  }

  function drawView(program: Program, { points }: FigureView, triangleCount: number) {
    const [point, picture] = [program.attribute('point'), program.attribute('picture')];
    const stride = VALUES_PER_POINT * Float32Array.BYTES_PER_ELEMENT;
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 4, gl.FLOAT, false, stride, 0);
    // The depth pass only needs the outline, and a compiler may then drop what it does not use.
    if (picture >= 0) {
      gl.enableVertexAttribArray(picture);
      gl.vertexAttribPointer(picture, 2, gl.FLOAT, false, stride, 4 * Float32Array.BYTES_PER_ELEMENT);
    }
    gl.drawElements(gl.TRIANGLES, triangleCount, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(point);
    if (picture >= 0) gl.disableVertexAttribArray(picture);
  }

  function drawDust(lights: Lights, time: number) {
    const { dust: program } = programs;
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(program.handle);
    gl.uniform2f(program.uniform('size'), size.width, size.height);
    gl.uniform1f(program.uniform('ratio'), size.ratio);
    gl.uniform1f(program.uniform('time'), time);
    setLights(program, lights);
    const seed = program.attribute('seed');
    gl.bindBuffer(gl.ARRAY_BUFFER, dust);
    gl.enableVertexAttribArray(seed);
    gl.vertexAttribPointer(seed, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, DUST_COUNT);
    gl.disableVertexAttribArray(seed);
  }

  /** The headline again, in front of the figure. Needs premultiplied blending. */
  function drawLetters({ x, y, width, height }: Rect) {
    if (!wall || !figureTarget || glyphBox === NO_LETTERS) return;
    const { letters } = programs;
    gl.useProgram(letters.handle);
    gl.uniform2f(letters.uniform('size'), size.width, size.height);
    gl.uniform1f(letters.uniform('ratio'), size.ratio);
    gl.uniform4f(letters.uniform('maskArea'), maskArea.left, maskArea.top, maskArea.right - maskArea.left, maskArea.bottom - maskArea.top);
    gl.uniform4f(letters.uniform('figureRect'), x, y, width, height);
    bindTexture(letters, 'wall', 0, wall.texture);
    bindTexture(letters, 'sharpMask', 1, sharpMask);
    bindTexture(letters, 'figure', 2, figureTarget.texture);
    const { ratio } = size;
    const [left, top] = [maskArea.left * ratio, (maskArea.top) * ratio];
    const [right, bottom] = [(maskArea.right + LETTER_SHADOW_PX) * ratio, (maskArea.bottom + LETTER_SHADOW_PX) * ratio];
    gl.viewport(Math.floor(left), Math.floor(canvas.height - bottom), Math.ceil(right - left), Math.ceil(bottom - top));
    drawQuad(letters);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /** The cheap part of every frame: the cached wall, the cached figure, the headline over it, then live dust. */
  function present(lights: Lights, dustTime: number | null) {
    if (!wall) return;
    const { copy } = programs;
    aim(null, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(copy.handle);
    bindTexture(copy, 'image', 0, wall.texture);
    drawQuad(copy);
    gl.enable(gl.BLEND);
    if (figureTarget && figureArea) {
      const { ratio } = size;
      const { x, y, width, height } = figureArea;
      gl.viewport(Math.round(x * ratio), Math.round(canvas.height - (y + height) * ratio), Math.round(width * ratio), Math.round(height * ratio));
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      bindTexture(copy, 'image', 0, figureTarget.texture);
      drawQuad(copy);
      gl.viewport(0, 0, canvas.width, canvas.height);
      drawLetters(figureArea);
    }
    if (dustTime !== null) drawDust(lights, dustTime);
  }

  function destroy() {
    [wall, softMask, halfMask, figureTarget].forEach((target) => deleteTarget(gl, target));
    deleteFigure(gl, figure);
    gl.deleteTexture(sharpMask);
    [quad, dust].forEach((buffer) => gl.deleteBuffer(buffer));
    Object.values(programs).forEach(({ handle }) => gl.deleteProgram(handle));
  }

  return {
    gl,
    resize,
    setLetters,
    setFigure: (next: Figure) => {
      figure = next;
    },
    drawWall,
    drawFigure,
    present,
    destroy,
  };
}

export type Renderer = ReturnType<typeof createRenderer>;

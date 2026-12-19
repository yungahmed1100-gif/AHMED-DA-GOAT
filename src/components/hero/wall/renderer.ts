import { deleteFigure, type FigureMesh } from './figure';
import { FIXTURE_COUNT, BLUR_FRAGMENT, COPY_FRAGMENT, DUST_FRAGMENT, DUST_VERTEX, FIGURE_FRAGMENT, FIGURE_VERTEX, QUAD_VERTEX, WALL_FRAGMENT } from './shaders';
import { createProgram, createTarget, createTexture, deleteTarget, type Program, type Target } from './gl';
import type { Box, GlyphMask } from './glyphMask';
import type { Vec3 } from './fixtures';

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
  yaw: number;
  pitch: number;
  /** Where the figure starts to dissolve, as a share of its height. 1 keeps it whole. */
  fade: number;
}

const DUST_COUNT = 320;
const PIXEL_BUDGET = 2_400_000;
const FIGURE_PIXEL_BUDGET = 2_600_000;
const FIGURE_SUPERSAMPLE = 1.5;
const FIGURE_MARGIN = 0.16;
const MAX_PIXEL_RATIO = 2;
const BLUR_STEP_PX = 0.3;
const SHADOW_REACH = 0.28;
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
    dust: createProgram(gl, DUST_VERTEX, DUST_FRAGMENT),
  };
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const dust = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dust);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: DUST_COUNT * 4 }, () => Math.random()), gl.STATIC_DRAW);
  const sharpMask = createTexture(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([0]));

  let size = { width: 1, height: 1, ratio: 1 };
  let wall: Target | null = null;
  let softMask: Target | null = null;
  let figureTarget: Target | null = null;
  let figureArea: Rect | null = null;
  let figure: FigureMesh | null = null;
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

  function setLetters(mask: GlyphMask | null) {
    if (!mask) {
      glyphBox = NO_LETTERS;
      return;
    }
    gl.bindTexture(gl.TEXTURE_2D, sharpMask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, mask.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    const { width, height } = mask.canvas;
    deleteTarget(gl, softMask);
    softMask = createTarget(gl, width, height);
    const half = createTarget(gl, width, height);
    const { blur } = programs;
    gl.disable(gl.BLEND);
    gl.useProgram(blur.handle);
    aim(half, width, height);
    bindTexture(blur, 'image', 0, sharpMask);
    gl.uniform2f(blur.uniform('stride'), BLUR_STEP_PX / size.width, 0);
    drawQuad(blur);
    aim(softMask, width, height);
    bindTexture(blur, 'image', 0, half.texture);
    gl.uniform2f(blur.uniform('stride'), 0, BLUR_STEP_PX / size.height);
    drawQuad(blur);
    deleteTarget(gl, half);

    const spread = SHADOW_REACH * Math.max(size.width, size.height);
    const { left, top, right, bottom } = mask.box;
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
    const rect = figure && pose ? pose.rect : { x: 0, y: 0, width: 0, height: 1 };
    gl.uniform4f(program.uniform('figureRect'), rect.x, rect.y, rect.width, rect.height);
    gl.uniform1f(program.uniform('figureFade'), Math.min(pose?.fade ?? 1, 0.995));
    bindTexture(program, 'sharpMask', 0, sharpMask);
    bindTexture(program, 'softMask', 1, softMask?.texture ?? sharpMask);
    bindTexture(program, 'figureMask', 2, figure?.albedo ?? sharpMask);
    setLights(program, lights);
    drawQuad(program);
  }

  function prepareFigureTarget({ rect }: FigurePose): Rect {
    const area = {
      x: rect.x - rect.width * FIGURE_MARGIN,
      y: rect.y - rect.height * 0.06,
      width: rect.width * (1 + FIGURE_MARGIN * 2),
      height: rect.height * 1.06,
    };
    const scale = Math.min(size.ratio * FIGURE_SUPERSAMPLE, Math.sqrt(FIGURE_PIXEL_BUDGET / (area.width * area.height)));
    const [width, height] = [Math.round(area.width * scale), Math.round(area.height * scale)];
    if (figureTarget?.width !== width || figureTarget.height !== height) {
      deleteTarget(gl, figureTarget);
      figureTarget = createTarget(gl, width, height, true);
    }
    return area;
  }

  function drawFigure(lights: Lights, pose: FigurePose) {
    if (!figure) return;
    figureArea = prepareFigureTarget(pose);
    if (!figureTarget) return;
    const { figure: program } = programs;
    aim(figureTarget, figureTarget.width, figureTarget.height);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program.handle);
    gl.uniform2f(program.uniform('sourceSize'), ...figure.size);
    gl.uniform4f(program.uniform('target'), figureArea.x, figureArea.y, figureArea.width, figureArea.height);
    gl.uniform4f(program.uniform('rect'), pose.rect.x, pose.rect.y, pose.rect.width, pose.rect.height);
    gl.uniform2f(program.uniform('turn'), pose.yaw, pose.pitch);
    gl.uniform1f(program.uniform('fade'), Math.min(pose.fade, 0.995));
    gl.uniform1f(program.uniform('reach'), FIGURE_BAR_REACH * (pose.rect.height / 700));
    gl.uniform1f(program.uniform('glow'), lights.glow * 0.05);
    bindTexture(program, 'albedo', 0, figure.albedo);
    bindTexture(program, 'relief', 1, figure.relief);
    setLights(program, lights);
    const position = program.attribute('position');
    gl.bindBuffer(gl.ARRAY_BUFFER, figure.positions);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 3, gl.SHORT, false, 8, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, figure.indices);
    gl.drawElements(gl.TRIANGLES, figure.count, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(position);
    gl.disable(gl.DEPTH_TEST);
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

  /** The cheap part of every frame: the cached wall, the cached figure, then live dust. */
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
    }
    if (dustTime !== null) drawDust(lights, dustTime);
  }

  function destroy() {
    [wall, softMask, figureTarget].forEach((target) => deleteTarget(gl, target));
    deleteFigure(gl, figure);
    gl.deleteTexture(sharpMask);
    [quad, dust].forEach((buffer) => gl.deleteBuffer(buffer));
    Object.values(programs).forEach(({ handle }) => gl.deleteProgram(handle));
  }

  return {
    gl,
    resize,
    setLetters,
    setFigure: (mesh: FigureMesh) => {
      figure = mesh;
    },
    drawWall,
    drawFigure,
    present,
    destroy,
  };
}

export type Renderer = ReturnType<typeof createRenderer>;

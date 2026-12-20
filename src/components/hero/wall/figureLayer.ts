import { deleteFigure, type Figure, type FigureView } from './figure';
import { createProgram, createTarget, deleteTarget, type Program, type Target } from './gl';
import type { Passes } from './passes';
import { sharesFor } from './pose';
import type { FigurePose, Lights, Rect } from './scene';
import { FIGURE_DEPTH_FRAGMENT, FIGURE_FRAGMENT, FIGURE_VERTEX } from './shaders/figure';
import { VALUES_PER_POINT } from './shape';

const PIXEL_BUDGET = 4_200_000;
/** On ordinary screens the figure is drawn larger than it shows, which keeps its edges clean. */
const SUPERSAMPLE = 1.5;
const BAR_REACH = 250;

/** The figure, lit and turned, drawn into its own picture. Only redrawn when the light or the pose changes. */
export function createFigureLayer(gl: WebGLRenderingContext, passes: Passes) {
  const programs = {
    color: createProgram(gl, FIGURE_VERTEX, FIGURE_FRAGMENT),
    depth: createProgram(gl, FIGURE_VERTEX, FIGURE_DEPTH_FRAGMENT),
  };
  let figure: Figure | null = null;
  let target: Target | null = null;
  let area: Rect | null = null;

  function prepareTarget({ rect }: FigurePose, ratio: number) {
    const scale = Math.min(ratio * SUPERSAMPLE, Math.sqrt(PIXEL_BUDGET / (rect.width * rect.height)));
    const [width, height] = [Math.round(rect.width * scale), Math.round(rect.height * scale)];
    if (target?.width === width && target.height === height) return;
    deleteTarget(gl, target);
    target = createTarget(gl, width, height, { hasDepth: true });
  }

  function draw(lights: Lights, pose: FigurePose, ratio: number) {
    if (!figure) return;
    const { views, triangles, triangleCount } = figure;
    prepareTarget(pose, ratio);
    if (!target) return;
    area = pose.rect;
    const { color: program, depth } = programs;
    const turn = [(pose.look.yaw * Math.PI) / 180, (pose.look.pitch * Math.PI) / 180] as const;
    passes.aim(target, target.width, target.height);
    gl.enable(gl.CULL_FACE);      // where a view is bent over itself, its folded part faces away
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(depth.handle);
    gl.uniform2f(depth.uniform('turn'), ...turn);
    gl.useProgram(program.handle);
    gl.uniform4f(program.uniform('rect'), pose.rect.x, pose.rect.y, pose.rect.width, pose.rect.height);
    gl.uniform2f(program.uniform('turn'), ...turn);
    gl.uniform1f(program.uniform('fade'), Math.min(pose.fade, 0.995));
    gl.uniform1f(program.uniform('reach'), BAR_REACH * (pose.rect.height / 700));
    gl.uniform1f(program.uniform('glow'), lights.glow * 0.05);
    passes.setLights(program, lights);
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
      gl.useProgram(depth.handle);
      passes.bindTexture(depth, 'color', 0, loaded.color);
      drawView(depth, loaded, triangleCount);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.colorMask(true, true, true, true);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.useProgram(program.handle);
      passes.bindTexture(program, 'color', 0, loaded.color);
      passes.bindTexture(program, 'light', 1, loaded.light);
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

  return {
    draw,
    setFigure: (next: Figure) => {
      figure = next;
    },
    /** A view as it was rendered, which the wall uses for the shadow. */
    outline: (view: number) => figure?.views[view]?.color ?? null,
    /** The finished picture and where it goes, once there is one. */
    picture: () => (target && area ? { texture: target.texture, area } : null),
    destroy() {
      deleteTarget(gl, target);
      deleteFigure(gl, figure);
      Object.values(programs).forEach(({ handle }) => gl.deleteProgram(handle));
    },
  };
}

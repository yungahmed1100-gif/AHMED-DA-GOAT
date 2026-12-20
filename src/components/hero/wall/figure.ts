import { createTexture } from './gl';
import { FACING_FRONT, FRONT, GLANCE_VIEW, GLANCE_VIEWS, SHUT_VIEW, VIEWS, VIEW_COUNT, loadOrder } from './pose';
import { GRID_COLUMNS, GRID_ROWS } from './shape';
import { loadImage, type ViewRequest } from './view';
import { createViewLoader } from './viewLoader';

/** The figure in one head pose: its colour and outline, how bright it is under each of six lights, and its shape. */
export interface FigureView {
  color: WebGLTexture;
  light: WebGLTexture;
  points: WebGLBuffer;
}

export interface Figure {
  views: readonly (FigureView | null)[];
  triangles: WebGLBuffer;
  triangleCount: number;
}

/** Of front-small.webp. The large views have the same proportions. */
export const FIGURE_WIDTH = 1280;
export const FIGURE_HEIGHT = 1096;

const numbered = (view: number) => String(view).padStart(2, '0');
/** The front in a smaller size, for phones and for the page without WebGL. */
export const stillFigureSrc = (base: string) => `${base}front-small.webp`;
/** A worker has another address than the page, so it needs full ones. */
const absolute = (src: string) => new URL(src, window.location.href).href;

function upload(gl: WebGLRenderingContext, image: ImageBitmap, format: number): WebGLTexture {
  const texture = createTexture(gl);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
  image.close();
  return texture;
}

function createTriangles(gl: WebGLRenderingContext): Pick<Figure, 'triangles' | 'triangleCount'> {
  const corners: number[] = [];
  for (let row = 0; row < GRID_ROWS - 1; row += 1) {
    for (let column = 0; column < GRID_COLUMNS - 1; column += 1) {
      const at = row * GRID_COLUMNS + column;
      corners.push(at, at + GRID_COLUMNS, at + 1, at + 1, at + GRID_COLUMNS, at + GRID_COLUMNS + 1);
    }
  }
  const triangles = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), gl.STATIC_DRAW);
  return { triangles, triangleCount: corners.length };
}

/** Handing a picture to the graphics chip takes a few milliseconds, so each one waits for a quiet moment of its own. */
const quietMoment = () =>
  new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout: 400 });
    else setTimeout(resolve, 24);
  });

/** What the head will do: follow the cursor, look over the glasses now and then, or keep still. Each needs other views. */
export type Moves = 'cursor' | 'glance' | 'none';

interface LoadOptions {
  base: string;
  moves: Moves;
  isCancelled: () => boolean;
  onView: (figure: Figure) => void;
}

function requestsFor(moves: Moves, base: string): readonly (ViewRequest & { view: number })[] {
  const files = (color: string, light: string, depth: string) => ({ color: absolute(color), light: absolute(light), depth: absolute(depth) });
  const ofGrid = (view: number, color = `${base}color-${numbered(view)}.webp`) => ({
    view,
    pose: VIEWS[view],
    ...files(color, `${base}light-${numbered(view)}.webp`, `${base}depth-${numbered(view)}.bin`),
  });
  if (moves === 'cursor') return loadOrder().map((view) => ofGrid(view));
  const front = { ...ofGrid(FRONT, stillFigureSrc(base)), pose: FACING_FRONT };
  if (moves === 'none') return [front];
  const down = GLANCE_VIEWS.map(({ view, pose }, step) => {
    const name = `${base}glance-${step + 1}`;
    return { view, pose, ...files(`${name}-color.webp`, `${name}-light.webp`, `${name}-depth.bin`) };
  });
  return [front, ...down];
}

/** Loads the front, then the rest one at a time, reporting after each so the head can move as soon as possible. */
export async function loadFigure(gl: WebGLRenderingContext, { base, moves, isCancelled, onView }: LoadOptions): Promise<void> {
  let figure: Figure = { views: Array.from({ length: VIEW_COUNT }, () => null), ...createTriangles(gl) };
  const add = (view: number, loaded: FigureView) => {
    figure = { ...figure, views: figure.views.map((current, index) => (index === view ? loaded : current)) };
    onView(figure);
  };
  const loader = createViewLoader();
  try {
    for (const { view, ...request } of requestsFor(moves, base)) {
      const files = await loader.load(request);
      const steps = [() => upload(gl, files.color, gl.RGBA), () => upload(gl, files.light, gl.LUMINANCE)];
      const textures: WebGLTexture[] = [];
      for (const step of steps) {
        await quietMoment();
        if (isCancelled()) return;
        textures.push(step());
      }
      const points = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferData(gl.ARRAY_BUFFER, files.shape, gl.STATIC_DRAW);
      add(view, { color: textures[0], light: textures[1], points });
    }
    const glance = figure.views[GLANCE_VIEW];
    if (!glance) return;
    const shut = await loadImage(absolute(`${base}glance-shut.webp`));
    await quietMoment();
    // Only the eyelids differ, so light and shape are those of the open eyes.
    if (!isCancelled()) add(SHUT_VIEW, { ...glance, color: upload(gl, shut, gl.RGBA) });
  } finally {
    loader.close();
  }
}

export function deleteFigure(gl: WebGLRenderingContext, figure: Figure | null): void {
  if (!figure) return;
  gl.deleteBuffer(figure.triangles);
  figure.views.forEach((view) => {
    if (!view) return;
    gl.deleteTexture(view.color);
    gl.deleteTexture(view.light);
    gl.deleteBuffer(view.points);
  });
}

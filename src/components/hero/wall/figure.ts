import { createTexture } from './gl';
import { FRONT, VIEWS, loadOrder } from './pose';
import { GRID_COLUMNS, GRID_ROWS, restingShape } from './shape';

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

export const FIGURE_WIDTH = 1280;
export const FIGURE_HEIGHT = 1096;

const numbered = (view: number) => String(view).padStart(2, '0');
export const figureColorSrc = (base: string, view = FRONT) => `${base}color-${numbered(view)}.webp`;

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

async function loadDepth(src: string): Promise<Uint16Array> {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`${src} answered ${response.status}`);
  return new Uint16Array(await response.arrayBuffer());
}

function upload(gl: WebGLRenderingContext, image: HTMLImageElement, format: number): WebGLTexture {
  const texture = createTexture(gl);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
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

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

interface LoadOptions {
  base: string;
  /** Without a mouse the head never turns, so one view is enough. */
  canTurn: boolean;
  isCancelled: () => boolean;
  onView: (figure: Figure) => void;
}

/** Loads the front, then the rest one at a time, reporting after each so the head can turn as soon as possible. */
export async function loadFigure(gl: WebGLRenderingContext, { base, canTurn, isCancelled, onView }: LoadOptions): Promise<void> {
  let figure: Figure = { views: VIEWS.map(() => null), ...createTriangles(gl) };
  for (const view of canTurn ? loadOrder() : [FRONT]) {
    const [color, light, depth] = await Promise.all([
      loadImage(figureColorSrc(base, view)),
      loadImage(`${base}light-${numbered(view)}.webp`),
      loadDepth(`${base}depth-${numbered(view)}.bin`),
    ]);
    const shape = restingShape(depth, VIEWS[view]);
    await nextFrame();
    if (isCancelled()) return;
    const points = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
    const loaded = { color: upload(gl, color, gl.RGBA), light: upload(gl, light, gl.LUMINANCE), points };
    figure = { ...figure, views: figure.views.map((current, index) => (index === view ? loaded : current)) };
    onView(figure);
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

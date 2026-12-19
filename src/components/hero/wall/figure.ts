import { createTexture } from './gl';

export interface FigureMesh {
  positions: WebGLBuffer;
  indices: WebGLBuffer;
  count: number;
  size: readonly [number, number];
  albedo: WebGLTexture;
  relief: WebGLTexture;
}

const HEADER_BYTES = 16;
const BYTES_PER_VERTEX = 8;

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

async function loadBinary(src: string): Promise<ArrayBuffer> {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`${src} answered ${response.status}`);
  return response.arrayBuffer();
}

/**
 * figure.bin: vertex count, index count, width and height (uint32), then int16 x, y, z * 8, 0 per
 * vertex, then uint16 triangle indices. Texture coordinates are x and y over width and height.
 */
export async function loadFigure(gl: WebGLRenderingContext, base: string, isCancelled: () => boolean): Promise<FigureMesh | null> {
  const [data, albedoImage, reliefImage] = await Promise.all([
    loadBinary(`${base}figure.bin`),
    loadImage(`${base}figure.webp`),
    loadImage(`${base}normal.webp`),
  ]);
  if (isCancelled()) return null;

  const [vertexCount, indexCount, width, height] = new Uint32Array(data, 0, 4);
  const positions = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positions);
  gl.bufferData(gl.ARRAY_BUFFER, new Int16Array(data, HEADER_BYTES, vertexCount * 4), gl.STATIC_DRAW);
  const indices = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data, HEADER_BYTES + vertexCount * BYTES_PER_VERTEX, indexCount), gl.STATIC_DRAW);

  const upload = (image: HTMLImageElement) => {
    const texture = createTexture(gl);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return texture;
  };
  return { positions, indices, count: indexCount, size: [width, height], albedo: upload(albedoImage), relief: upload(reliefImage) };
}

export function deleteFigure(gl: WebGLRenderingContext, figure: FigureMesh | null): void {
  if (!figure) return;
  [figure.positions, figure.indices].forEach((buffer) => gl.deleteBuffer(buffer));
  [figure.albedo, figure.relief].forEach((texture) => gl.deleteTexture(texture));
}

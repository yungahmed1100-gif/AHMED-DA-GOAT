import type { Pose } from './pose';
import { restingShape } from './shape';

export interface ViewRequest {
  color: string;
  light: string;
  depth: string;
  pose: Pose;
}

export interface ViewFiles {
  color: ImageBitmap;
  light: ImageBitmap;
  shape: Float32Array<ArrayBuffer>;
}

async function load(src: string): Promise<Response> {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`${src} answered ${response.status}`);
  return response;
}

export const loadImage = async (src: string) => createImageBitmap(await (await load(src)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const loadDepth = async (src: string) => new Uint16Array(await (await load(src)).arrayBuffer());

/** Fetches, decodes and computes everything one head pose needs. Heavy, so a worker does it where it can. */
export async function loadView({ color, light, depth, pose }: ViewRequest): Promise<ViewFiles> {
  const [colorImage, lightImage, depths] = await Promise.all([loadImage(color), loadImage(light), loadDepth(depth)]);
  return { color: colorImage, light: lightImage, shape: restingShape(depths, pose) };
}

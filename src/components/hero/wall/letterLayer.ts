import { createProgram, createTarget, createTexture, deleteTarget, type Target } from './gl';
import type { Box, GlyphMask } from './glyphMask';
import type { Passes } from './passes';
import { BLUR_FRAGMENT, QUAD_VERTEX } from './shaders/common';

const BLUR_STEP_PX = 0.3;

/** The headline as two pictures: its sharp shape, and a soft copy whose slope rounds the edges of the letters. */
export function createLetterLayer(gl: WebGLRenderingContext, passes: Passes) {
  const blur = createProgram(gl, QUAD_VERTEX, BLUR_FRAGMENT);
  const sharp = createTexture(gl);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
  let soft: Target | null = null;
  let half: Target | null = null;
  let area: Box | null = null;

  /** While the headline decodes this runs up to 20 times a second, so nothing is made anew. */
  function set(mask: GlyphMask | null) {
    area = mask?.area ?? null;
    if (!mask) return;
    const { width, height } = mask.canvas;
    const isSameSize = soft?.width === width && soft.height === height;
    gl.bindTexture(gl.TEXTURE_2D, sharp);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (isSameSize) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, mask.canvas);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, mask.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (!isSameSize) {
      [soft, half].forEach((target) => deleteTarget(gl, target));
      soft = createTarget(gl, width, height);
      half = createTarget(gl, width, height);
    }

    const { left, top, right, bottom } = mask.area;
    gl.disable(gl.BLEND);
    gl.useProgram(blur.handle);
    passes.aim(half, width, height);
    passes.bindTexture(blur, 'image', 0, sharp);
    gl.uniform2f(blur.uniform('stride'), BLUR_STEP_PX / (right - left), 0);
    passes.drawQuad(blur);
    passes.aim(soft, width, height);
    passes.bindTexture(blur, 'image', 0, half?.texture ?? sharp);
    gl.uniform2f(blur.uniform('stride'), 0, BLUR_STEP_PX / (bottom - top));
    passes.drawQuad(blur);
  }

  return {
    set,
    sharp,
    soft: () => soft?.texture ?? sharp,
    /** Where the letters are, or nothing before the fonts are there. */
    area: () => area,
    destroy() {
      [soft, half].forEach((target) => deleteTarget(gl, target));
      gl.deleteTexture(sharp);
      gl.deleteProgram(blur.handle);
    },
  };
}

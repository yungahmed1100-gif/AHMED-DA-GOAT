/**
 * Pieces shared by the shaders. Everything works in CSS pixels, y down, with the plaster at z = 0 and
 * z growing towards the viewer.
 *
 * GLSL ES 1.0 only indexes uniform arrays with constants or loop indices, so every function
 * takes its fixture as arguments and only main() touches the arrays.
 */
export const FIXTURE_COUNT = 3;

export const PRECISION = 'precision highp float;\n';

export const TONE = `
vec3 aces(vec3 x) {
  x *= 1.15;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 toScreen(vec3 light) { return pow(aces(light), vec3(1.0 / 2.2)); }
`;

export const QUAD_VERTEX = `
attribute vec2 corner;
varying vec2 uv;
void main() { uv = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }
`;

export const COPY_FRAGMENT = `${PRECISION}
uniform sampler2D image;
varying vec2 uv;
void main() { gl_FragColor = texture2D(image, uv); }
`;

export const BLUR_FRAGMENT = `${PRECISION}
uniform sampler2D image;
uniform vec2 stride;
varying vec2 uv;
void main() {
  float sum = texture2D(image, uv).r * 0.2270270270;
  sum += (texture2D(image, uv + stride).r + texture2D(image, uv - stride).r) * 0.1945945946;
  sum += (texture2D(image, uv + stride * 2.0).r + texture2D(image, uv - stride * 2.0).r) * 0.1216216216;
  sum += (texture2D(image, uv + stride * 3.0).r + texture2D(image, uv - stride * 3.0).r) * 0.0540540541;
  sum += (texture2D(image, uv + stride * 4.0).r + texture2D(image, uv - stride * 4.0).r) * 0.0162162162;
  gl_FragColor = vec4(vec3(sum), 1.0);
}
`;

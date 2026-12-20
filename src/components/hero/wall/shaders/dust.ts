import { FIXTURE_COUNT, PRECISION } from './common';

export const DUST_VERTEX = `
const int COUNT = ${FIXTURE_COUNT};
attribute vec4 seed;
uniform vec2 size;
uniform float ratio;
uniform float time;
uniform vec3 barA[COUNT];
uniform vec3 barB[COUNT];
uniform vec3 aim[COUNT];
uniform vec3 wash[COUNT];
varying vec3 glow;
void main() {
  vec3 P = vec3(
    mod(seed.x * size.x + sin(time * 0.11 + seed.w * 40.0) * 26.0 + time * (seed.z - 0.5) * 7.0, size.x),
    mod(seed.y * size.y - time * (3.0 + seed.w * 7.0), size.y),
    10.0 + seed.z * 90.0);
  glow = vec3(0.0);
  for (int i = 0; i < COUNT; i++) {
    vec3 ab = barB[i] - barA[i];
    vec3 near = barA[i] + ab * clamp(dot(P - barA[i], ab) / dot(ab, ab), 0.0, 1.0);
    vec3 d = P - near;
    float r2 = dot(d, d);
    glow += wash[i] * pow(max(dot(d / sqrt(r2 + 1.0), aim[i]), 0.0), 1.5) * length(ab) * 0.035 / (r2 + 900.0);
  }
  glow *= 0.65 + 0.35 * sin(time * (0.8 + seed.z * 2.2) + seed.w * 60.0);
  gl_Position = vec4(P.x / size.x * 2.0 - 1.0, 1.0 - P.y / size.y * 2.0, 0.0, 1.0);
  gl_PointSize = 1.2 + seed.w * 2.2;
}
`;

export const DUST_FRAGMENT = `${PRECISION}
varying vec3 glow;
void main() {
  float d = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(min(glow, vec3(0.9)) * smoothstep(0.5, 0.1, d), 1.0);
}
`;

import { CAMERA, PIVOT } from '../shape';
import { FIXTURE_COUNT, PRECISION, TONE } from './common';

/** light-NN.webp stores each light as a share of all six; this undoes the exposure of color-NN.webp. One over EXPOSURE in tools/figure/pack.py. */
const LIGHT_GAIN = 4.5;

/**
 * Takes a view that was rendered in one head pose and bends it into another: every point knows where it
 * sits when the head faces front, so it can be turned to any pose and seen through the same camera.
 */
export const FIGURE_VERTEX = `
attribute vec4 point;      // place at rest, share of the turn
attribute vec2 picture;    // where it shows in the rendered view
uniform vec2 turn;         // yaw and pitch in radians
const float NEAR = 2.0;    // distances from the camera that hold the whole figure
const float FAR = 4.0;
varying vec2 source;
varying vec2 shown;
const vec3 PIVOT = vec3(${PIVOT.map((value) => value.toFixed(3)).join(', ')});
void main() {
  vec2 angle = turn * point.w;
  vec3 p = point.xyz - PIVOT;
  float cy = cos(angle.x), sy = sin(angle.x), cp = cos(angle.y), sp = sin(angle.y);
  p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
  p = vec3(p.x * cy - p.y * sy, p.x * sy + p.y * cy, p.z) + PIVOT;
  float scale = ${CAMERA.distance.toFixed(3)} / (p.y - (${CAMERA.y.toFixed(3)}));
  shown = vec2(0.5 + p.x * scale / ${(CAMERA.tall * CAMERA.aspect).toFixed(5)},
    0.5 - ((p.z - ${CAMERA.z.toFixed(3)}) * scale - (${(CAMERA.middle - CAMERA.z).toFixed(4)})) / ${CAMERA.tall.toFixed(3)});
  source = picture;
  float away = clamp((p.y - (${CAMERA.y.toFixed(3)}) - NEAR) / (FAR - NEAR), 0.0, 1.0);
  gl_Position = vec4(shown.x * 2.0 - 1.0, 1.0 - shown.y * 2.0, away * 2.0 - 1.0, 1.0);
}
`;

/** Marks which part of a bent view is nearest. Where the jaw passes the collar, only the jaw may be drawn. */
export const FIGURE_DEPTH_FRAGMENT = `${PRECISION}
uniform sampler2D color;
varying vec2 source;
void main() {
  if (texture2D(color, source).a < 0.5) discard;
  gl_FragColor = vec4(0.0);
}
`;

/**
 * The figure is a photograph-like render, so it cannot be lit from its shape. Instead every view was
 * rendered under light from the left, right, top, bottom, front and behind. Any light in the room is a
 * mix of those six. Views are added up by weight, so the output is already multiplied by its share.
 */
export const FIGURE_FRAGMENT = `${PRECISION}
const int COUNT = ${FIXTURE_COUNT};
const float LIGHT_GAIN = ${LIGHT_GAIN.toFixed(1)};
const float WRAP = 0.3;        // share of a side light that reaches round to the front
const float PURITY = 0.82;     // a little less colour on skin than on the wall, so the face stays readable
const float SIDE_SPILL = 2.4;  // light the wall throws back from the side a bar hangs on
uniform sampler2D color;
uniform sampler2D light;       // 3 x 2 tiles: left, right, top / bottom, front, behind
uniform float weight;          // share of this view in the mix
uniform vec4 rect;             // where the figure stands, in CSS pixels
uniform float fade;
uniform float reach;           // how far in front of the figure the bars hang
uniform float glow;            // overall light level, for the light the wall throws back
uniform vec3 barA[COUNT];
uniform vec3 barB[COUNT];
uniform vec3 aim[COUNT];
uniform vec3 wash[COUNT];
uniform vec3 tube[COUNT];
varying vec2 source;
varying vec2 shown;
${TONE}
float tile(vec2 cell) {
  float v = texture2D(light, (cell + clamp(source, vec2(0.002), vec2(0.998))) / vec2(3.0, 2.0)).r;
  return v * v * LIGHT_GAIN;
}
void main() {
  vec4 skin = texture2D(color, source);
  float alpha = skin.a * (1.0 - smoothstep(fade, 1.0, shown.y));
  if (alpha < 0.004) discard;

  vec3 P = vec3(rect.xy + shown * rect.zw, 0.0);
  vec3 left = vec3(0.0), right = vec3(0.0), top = vec3(0.0), bottom = vec3(0.0), front = vec3(0.0), room = vec3(0.0);
  for (int i = 0; i < COUNT; i++) {
    if (wash[i].r + wash[i].g + wash[i].b < 0.0005) continue;
    vec3 A = vec3(barA[i].xy, reach), B = vec3(barB[i].xy, reach);
    for (int k = 0; k < 10; k++) {
      vec3 d = P - mix(A, B, (float(k) + 0.5) / 10.0);
      float r2 = dot(d, d) + 900.0;
      vec3 dir = d / sqrt(r2);
      float aimed = pow(clamp(dot(dir, aim[i]) * 0.65 + 0.35, 0.0, 1.0), 1.5) / r2;
      vec3 ray = mix(vec3(dot(wash[i], vec3(0.333))), wash[i], PURITY) * aimed * length(B - A) / 10.0;
      vec3 part = dir * dir;      // the squares add up to one, so no light is lost or invented
      vec3 side = ray * part.x;
      front += side * WRAP;
      side *= 1.0 - WRAP;
      if (dir.x > 0.0) left += side; else right += side;
      if (dir.y > 0.0) top += ray * part.y; else bottom += ray * part.y;
      front += ray * part.z;
    }
    room += tube[i];
    vec3 spill = tube[i] * glow * SIDE_SPILL;
    // A bar may hang right above the figure, so its light passes from one side to the other gradually.
    float isLeft = smoothstep(-0.25, 0.25, (P.x - 0.5 * (barA[i].x + barB[i].x)) / rect.z);
    left += spill * isLeft;
    right += spill * (1.0 - isLeft);
  }
  vec3 behind = room * 0.75;
  vec3 fill = room * glow * 1.9;
  front += fill;
  top += fill * 0.6;

  vec3 lit = left * tile(vec2(0.0, 0.0)) + right * tile(vec2(1.0, 0.0)) + top * tile(vec2(2.0, 0.0))
    + bottom * tile(vec2(0.0, 1.0)) + front * tile(vec2(1.0, 1.0)) + behind * tile(vec2(2.0, 1.0));
  gl_FragColor = vec4(toScreen(pow(skin.rgb, vec3(2.2)) * lit * 1.6) * alpha, alpha) * weight;
}
`;

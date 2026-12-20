import { CAMERA, PIVOT } from './shape';

/**
 * GLSL for the lit wall. Everything works in CSS pixels, y down, with the plaster at z = 0 and
 * z growing towards the viewer.
 *
 * GLSL ES 1.0 only indexes uniform arrays with constants or loop indices, so every function
 * takes its fixture as arguments and only main() touches the arrays.
 */
export const FIXTURE_COUNT = 3;
export const LETTER_Z = 12;
/** light-NN.webp stores each light as a share of all six; this undoes the exposure of color-NN.webp. One over EXPOSURE in tools/figure/pack.py. */
const LIGHT_GAIN = 4.5;

const PRECISION = 'precision highp float;\n';

const TONE = `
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

export const WALL_FRAGMENT = `${PRECISION}
const int COUNT = ${FIXTURE_COUNT};
const float LETTER_Z = ${LETTER_Z.toFixed(1)};
const float FIGURE_Z = 34.0;

uniform vec2 size;
uniform float ratio;
uniform sampler2D sharpMask;
uniform sampler2D softMask;
uniform sampler2D figureMask;
uniform vec4 figureRect;   // x, y, width, height; width 0 means no figure
uniform float figureFade;
uniform vec4 glyphBox;     // left, top, right, bottom, already widened
uniform vec3 barA[COUNT];
uniform vec3 barB[COUNT];
uniform vec3 aim[COUNT];
uniform vec3 wash[COUNT];  // colour x power x level x dimmer
uniform vec3 tube[COUNT];  // colour x level x dimmer, never the power
${TONE}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float valueNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float plaster(vec2 p) {
  // Each octave is turned, so the noise lattice never lines up into a visible grid.
  vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * p;
  vec2 r = mat2(0.28, 0.96, -0.96, 0.28) * p;
  return valueNoise(p * 0.021) * 0.5 + valueNoise(q * 0.09) * 0.32 + valueNoise(r * 0.29) * 0.18;
}
vec2 maskUv(vec2 p) { return vec2(p.x / size.x, 1.0 - p.y / size.y); }
float sharp(vec2 p) { return texture2D(sharpMask, maskUv(p)).r; }
float soft(vec2 p) { return texture2D(softMask, maskUv(p)).r; }

/** Integral of the light arriving from a long bar. A point light cannot give this even wash. */
float irradiance(vec3 P, vec3 n, vec3 A, vec3 B, vec3 F) {
  float sum = 0.0;
  for (int i = 0; i < 14; i++) {
    vec3 d = P - mix(A, B, (float(i) + 0.5) / 14.0);
    float r2 = dot(d, d) + 60.0;
    vec3 dir = d / sqrt(r2);
    sum += pow(max(dot(dir, F), 0.0), 1.5) * max(dot(n, -dir), 0.0) / r2;
  }
  return sum * length(B - A) / 14.0;
}

float figureCover(vec2 q) {
  vec2 f = (q - figureRect.xy) / figureRect.zw;
  if (f.x <= 0.0 || f.x >= 1.0 || f.y <= 0.0) return 0.0;
  return texture2D(figureMask, vec2(f.x, min(f.y, 0.995))).a * (1.0 - smoothstep(figureFade, 1.0, f.y));
}

/** Share of the bar that a point can see, past the letters and past the figure. */
float visibility(vec2 p, float z, vec3 A, vec3 B, float jitter, bool nearLetters) {
  float seen = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 L = mix(A, B, (float(i) + jitter) / 8.0);
    float open = 1.0;
    if (nearLetters) {
      vec2 q = p + (L.xy - p) * LETTER_Z / L.z;
      float hit = 0.0;
      for (int k = 1; k <= 8; k++) hit = max(hit, sharp(mix(p, q, (float(k) - 0.5 + 0.5 * jitter) / 8.0)));
      open = 1.0 - smoothstep(0.4, 0.6, hit);
    }
    if (figureRect.z > 0.0) open *= 1.0 - 0.9 * figureCover(mix(p, L.xy, (FIGURE_Z - z) / (L.z - z)));
    seen += open;
  }
  return seen / 8.0;
}

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x / ratio, size.y - gl_FragCoord.y / ratio);
  bool nearLetters = p.x > glyphBox.x && p.y > glyphBox.y && p.x < glyphBox.z && p.y < glyphBox.w;

  float grain = plaster(p);
  vec2 tilt = vec2(plaster(p + vec2(1.2, 0.0)) - grain, plaster(p + vec2(0.0, 1.2)) - grain);
  vec3 baseColor = vec3(0.055, 0.07, 0.095) * (0.88 + 0.24 * grain);
  vec3 baseNormal = normalize(vec3(-tilt * 2.6, 1.0));
  vec3 basePoint = vec3(p, 0.0);
  bool isSide = false;

  float face = 0.0;
  vec3 faceNormal = vec3(0.0, 0.0, 1.0);
  if (nearLetters) {
    face = smoothstep(0.28, 0.72, sharp(p));
    vec2 slope = vec2(soft(p + vec2(0.75, 0.0)) - soft(p - vec2(0.75, 0.0)), soft(p + vec2(0.0, 0.75)) - soft(p - vec2(0.0, 0.75)));
    faceNormal = normalize(vec3(-slope * 3.2, 1.0));
    if (face < 0.995) {
      for (int i = 1; i <= 7; i++) {
        float depth = float(i) / 7.0;
        vec2 q = p - vec2(1.5, 2.6) * depth;
        if (sharp(q) > 0.5) {
          vec2 outward = -vec2(sharp(q + vec2(1.0, 0.0)) - sharp(q - vec2(1.0, 0.0)), sharp(q + vec2(0.0, 1.0)) - sharp(q - vec2(0.0, 1.0)));
          baseNormal = normalize(vec3(outward + vec2(1e-4), 0.12));
          basePoint = vec3(p, LETTER_Z * (1.0 - depth));
          baseColor = vec3(0.86, 0.86, 0.84) * 0.62 * (1.0 - 0.45 * depth);
          isSide = true;
          break;
        }
      }
    }
  }

  float jitter = hash(gl_FragCoord.xy);
  vec3 base = vec3(0.0), top = vec3(0.0), bars = vec3(0.0);
  for (int i = 0; i < COUNT; i++) {
    if (tube[i].r + tube[i].g + tube[i].b < 0.0005) continue;
    if (face < 0.995) {
      float light = irradiance(basePoint, baseNormal, barA[i], barB[i], aim[i]);
      if (!isSide && light > 0.00001) light *= visibility(p, 0.0, barA[i], barB[i], jitter, nearLetters);
      base += wash[i] * light;
    }
    if (face > 0.005) {
      float light = irradiance(vec3(p, LETTER_Z), faceNormal, barA[i], barB[i], aim[i]);
      top += wash[i] * light * visibility(p, LETTER_Z, barA[i], barB[i], jitter, false);
    }
    float d = segmentDistance(p, barA[i].xy, barB[i].xy);
    float core = smoothstep(2.4, 0.7, d) * 7.0;
    bars += mix(tube[i], vec3(dot(tube[i], vec3(0.4))), 0.55) * core;
    bars += tube[i] * (exp(-d * d / 240.0) * 0.55 + exp(-d / 90.0) * 0.045);
  }

  vec3 color = mix(base * baseColor, top * vec3(0.86, 0.86, 0.84), face) + bars + vec3(0.0011, 0.0019, 0.0036);
  gl_FragColor = vec4(toScreen(color) + (hash(gl_FragCoord.xy + 17.0) - 0.5) / 255.0, 1.0);
}
`;

/**
 * Takes a view that was rendered in one head pose and bends it into another: every point knows where it
 * sits when the head faces front, so it can be turned to any pose and seen through the same camera.
 */
export const FIGURE_VERTEX = `
attribute vec4 point;      // place at rest, share of the turn
attribute vec2 picture;    // where it shows in the rendered view
uniform vec2 turn;         // yaw and pitch in radians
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
  gl_Position = vec4(shown.x * 2.0 - 1.0, 1.0 - shown.y * 2.0, 0.0, 1.0);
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
    if (barA[i].x + barB[i].x < 2.0 * P.x) left += spill; else right += spill;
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

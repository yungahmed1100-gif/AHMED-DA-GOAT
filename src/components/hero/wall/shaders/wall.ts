import { FIXTURE_COUNT, PRECISION, TONE } from './common';

/** How far the letters stand off the plaster. */
const LETTER_Z = 12;

export const WALL_FRAGMENT = `${PRECISION}
const int COUNT = ${FIXTURE_COUNT};
const float LETTER_Z = ${LETTER_Z.toFixed(1)};
const float FIGURE_Z = 34.0;
const vec3 RESOLVING = vec3(1.9, 0.07, 0.10);   // berry, in linear light

uniform vec2 size;
uniform float ratio;
uniform sampler2D sharpMask;  // red: shape of the letters, green: the ones still resolving
uniform sampler2D softMask;
uniform vec4 maskArea;        // left, top, width, height of the part both masks cover
uniform sampler2D figureMask;
uniform vec4 figureRect;   // x, y, width, height; width 0 means no figure
uniform float figureFade;
uniform vec4 glyphBox;     // left, top, right, bottom, already widened
uniform vec3 barA[COUNT];
uniform vec3 barB[COUNT];
uniform vec3 aim[COUNT];
uniform vec3 wash[COUNT];  // colour x power x level x dimmer
uniform vec3 tube[COUNT];  // colour x level x dimmer, never the power
uniform vec2 start[COUNT]; // while a tube starts: how far in from its ends it is lit, and how much the ends glow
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
vec2 maskUv(vec2 p) { vec2 q = (p - maskArea.xy) / maskArea.zw; return vec2(q.x, 1.0 - q.y); }
float sharp(vec2 p) { return texture2D(sharpMask, maskUv(p)).r; }
float resolving(vec2 p) { vec2 mark = texture2D(sharpMask, maskUv(p)).rg; return smoothstep(0.3, 0.7, mark.g / max(mark.r, 0.05)); }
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
float visibility(vec2 p, float z, vec3 A, vec3 B, float jitter, bool nearLetters, bool isBehindFigure) {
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
    if (isBehindFigure && figureRect.z > 0.0) open *= 1.0 - 0.9 * figureCover(mix(p, L.xy, (FIGURE_Z - z) / (L.z - z)));
    seen += open;
  }
  return seen / 8.0;
}

float alongSegment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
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
  float mark = 0.0;          // 1 on a letter that is still resolving

  float face = 0.0;
  vec3 faceNormal = vec3(0.0, 0.0, 1.0);
  if (nearLetters) {
    face = smoothstep(0.28, 0.72, sharp(p));
    if (face > 0.005) mark = resolving(p);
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
          mark = max(mark * face, resolving(q));
          break;
        }
      }
    }
  }

  float jitter = hash(gl_FragCoord.xy);
  vec3 base = vec3(0.0), top = vec3(0.0), bars = vec3(0.0);
  for (int i = 0; i < COUNT; i++) {
    if (tube[i].r + tube[i].g + tube[i].b + start[i].y < 0.0005) continue;
    if (face < 0.995) {
      float light = irradiance(basePoint, baseNormal, barA[i], barB[i], aim[i]);
      if (!isSide && light > 0.00001) light *= visibility(p, 0.0, barA[i], barB[i], jitter, nearLetters, true);
      base += wash[i] * light;
    }
    if (face > 0.005) {
      float light = irradiance(vec3(p, LETTER_Z), faceNormal, barA[i], barB[i], aim[i]);
      top += wash[i] * light * visibility(p, LETTER_Z, barA[i], barB[i], jitter, false, false);      // the headline stands in front of the figure
    }
    float along = alongSegment(p, barA[i].xy, barB[i].xy);
    float d = length(p - mix(barA[i].xy, barB[i].xy, along));
    float fromEnd = 1.0 - abs(along * 2.0 - 1.0);
    float gas = 1.0 - smoothstep(start[i].x, start[i].x + 0.3, fromEnd) * step(start[i].x, 0.99);
    float core = smoothstep(2.4, 0.7, d) * 7.0;
    bars += mix(tube[i], vec3(dot(tube[i], vec3(0.4))), 0.55) * core * gas;
    bars += tube[i] * (exp(-d * d / 240.0) * 0.55 + exp(-d / 90.0) * 0.045) * gas;
    float heat = fromEnd * length(barB[i].xy - barA[i].xy) * 0.5;      // the wire at each end glows before the gas does
    bars += vec3(1.0, 0.34, 0.1) * start[i].y * exp(-heat / 5.0) * (smoothstep(2.4, 0.7, d) * 1.6 + exp(-d * d / 90.0) * 0.22);
  }

  // Blue light on red paint is black, so resolving letters answer to how much light there is, not to its colour.
  vec3 paint = vec3(0.86, 0.86, 0.84);
  vec3 lettered = mix(top * paint, dot(top, vec3(0.45)) * RESOLVING, mark);
  vec3 ground = isSide ? mix(base * baseColor, dot(base * baseColor, vec3(0.45)) * RESOLVING, mark) : base * baseColor;
  vec3 color = mix(ground, lettered, face) + bars + vec3(0.0011, 0.0019, 0.0036);
  gl_FragColor = vec4(toScreen(color) + (hash(gl_FragCoord.xy + 17.0) - 0.5) / 255.0, 1.0);
}
`;

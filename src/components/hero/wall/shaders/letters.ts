import { PRECISION } from './common';

/**
 * Lifts the lit letters off the finished wall and lays them over the figure, with a soft shadow on it.
 * The letters are already lit and coloured there, so this only has to know where they are.
 */
export const LETTERS_FRAGMENT = `${PRECISION}
uniform sampler2D wall;
uniform sampler2D sharpMask;
uniform sampler2D figure;
uniform vec2 size;
uniform float ratio;
uniform vec4 maskArea;
uniform vec4 figureRect;
float sharp(vec2 p) {
  vec2 q = (p - maskArea.xy) / maskArea.zw;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0;
  return texture2D(sharpMask, vec2(q.x, 1.0 - q.y)).r;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x / ratio, size.y - gl_FragCoord.y / ratio);
  vec2 f = (p - figureRect.xy) / figureRect.zw;
  if (f.x <= 0.0 || f.x >= 1.0 || f.y <= 0.0 || f.y >= 1.0) discard;
  float body = texture2D(figure, vec2(f.x, 1.0 - f.y)).a;
  if (body < 0.004) discard;
  float letter = smoothstep(0.28, 0.72, sharp(p));
  for (int i = 1; i <= 7; i++) letter = max(letter, step(0.5, sharp(p - vec2(1.5, 2.6) * float(i) / 7.0)));
  float shadow = 0.0;
  for (int i = 0; i < 16; i++) {
    float turn = float(i) * 2.39996;
    shadow += sharp(p - vec2(7.0, 13.0) - vec2(cos(turn), sin(turn)) * sqrt(float(i) + 0.5) * 3.4);
  }
  float dark = shadow / 16.0 * 0.62 * body * (1.0 - letter);
  vec3 lit = texture2D(wall, gl_FragCoord.xy / (size * ratio)).rgb;
  gl_FragColor = vec4(lit * letter, letter + dark);
}
`;

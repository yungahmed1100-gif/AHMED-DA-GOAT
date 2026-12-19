export type Vec3 = readonly [number, number, number];

export interface FixtureSpec {
  id: string;
  label: string;
  colorName: string;
  /** Linear light colour used by the shader. */
  color: Vec3;
  /** Interface colour, for the switch. */
  css: string;
  power: number;
  /** Distance off the wall, in CSS pixels. */
  standoff: number;
  /** Which side of the bar the light leaves from. */
  side: 1 | -1;
  isOnByDefault: boolean;
  /** Seconds after load before the tube strikes. */
  strikeDelay: number;
}

/** Centre and length in CSS pixels, angle in radians. */
export interface Placement {
  x: number;
  y: number;
  length: number;
  angle: number;
}

export interface Segment {
  a: Vec3;
  b: Vec3;
  aim: Vec3;
}

export const FIXTURES: readonly FixtureSpec[] = [
  { id: 'washer', label: 'Wall washer', colorName: 'Icy blue', color: [0.34, 0.76, 1], css: '#b3e6fb', power: 620, standoff: 66, side: 1, isOnByDefault: true, strikeDelay: 0.55 },
  { id: 'grazer', label: 'Grazer', colorName: 'Berry red', color: [1, 0.03, 0.045], css: '#ff5a68', power: 980, standoff: 62, side: 1, isOnByDefault: true, strikeDelay: 0.93 },
  { id: 'uplight', label: 'Uplight', colorName: 'Daylight', color: [0.9, 0.94, 1], css: '#f2f7fa', power: 300, standoff: 70, side: -1, isOnByDefault: false, strikeDelay: 0 },
];

/** Seconds and level. A striking tube jumps between these, it never fades. */
const STRIKE: readonly (readonly [number, number])[] = [
  [0, 0], [0.05, 1], [0.09, 0], [0.2, 0.75], [0.24, 0.06], [0.4, 1], [0.45, 0.3], [0.58, 0.92], [0.66, 0.7], [0.8, 1],
];
export const STRIKE_SECONDS = 0.8;
export const FADE_SECONDS = 0.14;
const AIM_TILT = 0.62;
export const PHONE_WIDTH = 860;

export function strikeLevel(seconds: number): number {
  return STRIKE.reduce((level, [time, value]) => (seconds >= time ? value : level), 0);
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

interface LayoutInput {
  width: number;
  height: number;
  headerBottom: number;
  lettersTop: number;
  panelTop: number;
}

/** Where every bar hangs before the visitor moves it. None of them may cross the copy. */
export function defaultPlacements({ width, height, headerBottom, lettersTop, panelTop }: LayoutInput): Placement[] {
  if (width < PHONE_WIDTH) {
    return [
      { x: width * 0.47, y: headerBottom + 26, length: width * 0.84, angle: -0.015 },
      { x: width - 16, y: headerBottom + 140, length: 160, angle: 1.52 },
      { x: width * 0.5, y: height - 9, length: width * 0.86, angle: 0 },
    ];
  }
  const washerLength = width * 0.42;
  const grazerTop = headerBottom + 34;
  const grazerLength = Math.max(Math.min(height * 0.38, panelTop - 28 - grazerTop), 120);
  return [
    {
      x: width * 0.035 + washerLength / 2,
      y: Math.max(headerBottom + 30 + washerLength * 0.02, lettersTop - clamp(height * 0.14, 64, 140)),
      length: washerLength,
      angle: -0.035,
    },
    { x: width * 0.945, y: grazerTop + grazerLength / 2, length: grazerLength, angle: 1.5 },
    { x: width * 0.66, y: height - 12, length: width * 0.36, angle: 0 },
  ];
}

export function toSegment({ x, y, length, angle }: Placement, { standoff, side }: FixtureSpec): Segment {
  const dx = (Math.cos(angle) * length) / 2;
  const dy = (Math.sin(angle) * length) / 2;
  const flat = Math.cos(AIM_TILT) * side;
  return {
    a: [x - dx, y - dy, standoff],
    b: [x + dx, y + dy, standoff],
    aim: [-Math.sin(angle) * flat, Math.cos(angle) * flat, -Math.sin(AIM_TILT)],
  };
}

/** Distance from a point to a bar, and how far along the bar (0 to 1) the nearest spot is. */
export function nearestOnBar(px: number, py: number, { a, b }: Segment): { distance: number; along: number } {
  const [abx, aby] = [b[0] - a[0], b[1] - a[1]];
  const along = clamp(((px - a[0]) * abx + (py - a[1]) * aby) / (abx * abx + aby * aby), 0, 1);
  return { along, distance: Math.hypot(px - a[0] - abx * along, py - a[1] - aby * along) };
}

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

/** Seconds between two flashes of a starting tube. */
export const BEAT = 0.37;

export const FIXTURES: readonly FixtureSpec[] = [
  { id: 'washer', label: 'Wall washer', colorName: 'Icy blue', color: [0.34, 0.76, 1], css: '#b3e6fb', power: 620, standoff: 66, side: 1, isOnByDefault: true, strikeDelay: 0.15 },
  { id: 'grazer', label: 'Grazer', colorName: 'Berry red', color: [1, 0.03, 0.045], css: '#ff5a68', power: 980, standoff: 62, side: 1, isOnByDefault: true, strikeDelay: 0.15 + BEAT },
  { id: 'uplight', label: 'Uplight', colorName: 'Daylight', color: [0.9, 0.94, 1], css: '#f2f7fa', power: 300, standoff: 70, side: -1, isOnByDefault: false, strikeDelay: 0 },
];

/**
 * How a cold tube starts. It flashes a few times, each time a little stronger and further in from its ends,
 * then the gas catches, dips once and warms up. The flashes are BEAT apart and the second tube starts one BEAT
 * later, so both flash together: never more than three times in a second, which is the limit for people with
 * photosensitive epilepsy.
 */
const FLASHES = [
  { at: 0.06, level: 0.5, spread: 0.2 },
  { at: 0.06 + BEAT, level: 0.72, spread: 0.42 },
  { at: 0.06 + BEAT * 2, level: 0.88, spread: 0.7 },
] as const;
const FLASH_SECONDS = 0.05;
const AFTERGLOW_SECONDS = 0.045;
const CATCH_AT = 0.06 + BEAT * 3;
const CATCH_LEVEL = 0.6;
const DIP_AT = CATCH_AT + BEAT;
const DIP_SECONDS = 0.07;
const DIP_LEVEL = 0.45;
export const STRIKE_SECONDS = 2.2;
export const FADE_SECONDS = 0.14;
const AIM_TILT = 0.62;
export const PHONE_WIDTH = 860;
/** A phone on its side. `low` in index.css repeats it. */
const LOW_HEIGHT = 500;

export type HeroLayout = 'desk' | 'phone' | 'low';
export const layoutFor = (width: number, height: number): HeroLayout => {
  if (height < LOW_HEIGHT && width > height) return 'low';
  return width < PHONE_WIDTH ? 'phone' : 'desk';
};

const flashAt = (seconds: number) => FLASHES.filter(({ at }) => seconds >= at).at(-1);

/** How bright a starting tube is, 0 to 1. */
export function strikeLevel(seconds: number): number {
  if (seconds >= STRIKE_SECONDS) return 1;
  if (seconds >= CATCH_AT) {
    const left = 1 - (seconds - CATCH_AT) / (STRIKE_SECONDS - CATCH_AT);
    const warm = 1 - (1 - CATCH_LEVEL) * left * left;
    return seconds >= DIP_AT && seconds < DIP_AT + DIP_SECONDS ? warm * DIP_LEVEL : warm;
  }
  const flash = flashAt(seconds);
  if (!flash) return 0;
  return flash.level * Math.exp(-Math.max(seconds - flash.at - FLASH_SECONDS, 0) / AFTERGLOW_SECONDS);
}

/** What the tube itself looks like meanwhile: how far in from its ends it is lit, and how much the ends glow. */
export function strikeLook(seconds: number): { spread: number; ember: number } {
  if (seconds < 0) return { spread: 1, ember: 0 };
  if (seconds >= CATCH_AT) return { spread: 1, ember: Math.max(1 - (seconds - CATCH_AT) / 0.6, 0) };
  return { spread: flashAt(seconds)?.spread ?? 0, ember: Math.min(seconds / 0.3, 1) };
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
  const layout = layoutFor(width, height);
  if (layout === 'low') {
    const length = width * 0.36;
    return [
      { x: 20 + length / 2, y: headerBottom + 8, length, angle: -0.015 },
      { x: width - 16, y: height * 0.5, length: height * 0.5, angle: 1.52 },
      { x: width * 0.72, y: height - 8, length: width * 0.4, angle: 0 },
    ];
  }
  if (layout === 'phone') {
    const grazer = Math.min(160, height * 0.2);
    return [
      { x: width * 0.47, y: headerBottom + 20, length: width * 0.84, angle: -0.015 },
      { x: width - 16, y: headerBottom + 56 + grazer / 2, length: grazer, angle: 1.52 },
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

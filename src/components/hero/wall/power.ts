import { FADE_SECONDS, FIXTURES, STRIKE_SECONDS, strikeLevel, strikeLook, toSegment, type Placement, type Vec3 } from './fixtures';
import type { Lights } from './scene';

/** What a fixture is doing. `since` is in seconds on the performance clock. */
export interface Power {
  mode: 'off' | 'striking' | 'on' | 'fading';
  since: number;
  from: number;
}

export const powerAtStart = (now: number, isMotionReduced: boolean): Power[] =>
  FIXTURES.map(({ isOnByDefault, strikeDelay }) => ({
    mode: !isOnByDefault ? 'off' : isMotionReduced ? 'on' : 'striking',
    since: now + strikeDelay,
    from: 0,
  }));

export function levelOf({ mode, since, from }: Power, now: number): number {
  const elapsed = now - since;
  if (mode === 'on') return 1;
  if (mode === 'striking') return elapsed < 0 ? 0 : strikeLevel(elapsed);
  if (mode === 'fading') return from * Math.min(Math.max(1 - elapsed / FADE_SECONDS, 0), 1);
  return 0;
}

export const isChanging = ({ mode }: Power) => mode === 'striking' || mode === 'fading';

/** Moves finished strikes and fades to their resting mode. */
export const settled = (power: readonly Power[], now: number): Power[] =>
  power.map((state) => {
    if (state.mode === 'striking' && now - state.since >= STRIKE_SECONDS) return { ...state, mode: 'on' };
    if (state.mode === 'fading' && now - state.since >= FADE_SECONDS) return { ...state, mode: 'off' };
    return state;
  });

export function switched(state: Power, isOn: boolean, now: number, isMotionReduced: boolean): Power {
  if (isMotionReduced) return { ...state, mode: isOn ? 'on' : 'off' };
  if (isOn) return { mode: 'striking', since: now, from: 0 };
  return { mode: 'fading', since: now, from: levelOf(state, now) };
}

const scaled = (color: Vec3, factor: number): Vec3 => [color[0] * factor, color[1] * factor, color[2] * factor];

/** Everything the shaders need to know about the bars at one moment. */
export function readLights(power: readonly Power[], placements: readonly Placement[], dimmer: number, now: number): Lights {
  const levels = power.map((state) => levelOf(state, now) * dimmer);
  const segments = FIXTURES.map((spec, index) => toSegment(placements[index], spec));
  return {
    a: segments.map(({ a }) => a),
    b: segments.map(({ b }) => b),
    aim: segments.map(({ aim }) => aim),
    wash: FIXTURES.map(({ color, power: watts }, index) => scaled(color, watts * levels[index])),
    tube: FIXTURES.map(({ color }, index) => scaled(color, levels[index])),
    start: power.map(({ mode, since }) => {
      const { spread, ember } = strikeLook(mode === 'striking' ? now - since : Infinity);
      return [spread, ember] as const;
    }),
    glow: Math.min(levels.reduce((sum, level) => sum + level, 0) / 2, 1),
  };
}

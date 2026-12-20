/** Text that decodes into other text, character by character, out of a cipher of glyphs. Everything here is pure. */
export const GLYPHS = '#%&*+=-_/\\<>[]{}?!$@0123456789';
/** A position never shows a new glyph sooner than this. */
export const REROLL_MS = 50;

export interface Timing {
  /** Milliseconds between one character starting and the next. */
  step: number;
  startJitter: number;
  length: number;
  lengthJitter: number;
}

export const HEADLINE_TIMING: Timing = { step: 28, startJitter: 120, length: 180, lengthJitter: 420 };
export const MENU_TIMING: Timing = { step: 22, startJitter: 60, length: 120, lengthJitter: 200 };

/** A long text takes no longer than a short one to get going, so a paragraph never keeps its reader waiting. */
const LONGEST_SWEEP_MS = 1300;
export const proseTiming = (length: number): Timing => ({ step: Math.min(26, LONGEST_SWEEP_MS / Math.max(length, 1)), startJitter: 110, length: 170, lengthJitter: 330 });

type Random = () => number;

export interface Cell {
  line: number;
  column: number;
  /** Empty where that text has no character. */
  from: string;
  to: string;
  start: number;
  end: number;
}

export interface Plan {
  cells: readonly Cell[];
  duration: number;
}

export type CellState = 'waiting' | 'resolving' | 'settled';

export interface Shown extends Cell {
  char: string;
  state: CellState;
}

/** The lines count as one sequence: the second line carries on where the first stops. */
export function planScramble(from: readonly string[], to: readonly string[], timing: Timing, random: Random): Plan {
  const lines = Array.from({ length: Math.max(from.length, to.length) }, (_, line) => ({ from: from[line] ?? '', to: to[line] ?? '' }));
  const places = lines.flatMap((texts, line) =>
    Array.from({ length: Math.max(texts.from.length, texts.to.length) }, (_, column) => ({ line, column, from: texts.from[column] ?? '', to: texts.to[column] ?? '' })),
  );
  const cells = places.map((place, index) => {
    const start = index * timing.step + random() * timing.startJitter;
    return { ...place, start, end: start + timing.length + random() * timing.lengthJitter };
  });
  return { cells, duration: Math.max(0, ...cells.map(({ end }) => end)) };
}

/** The same plan with nothing started yet, for text whose characters start one by one as the page is scrolled. */
export const holdPlan = ({ cells }: Plan): Plan => ({ cells: cells.map((cell) => ({ ...cell, start: Infinity, end: Infinity })), duration: Infinity });

/** Starts every character before `reached` that has not started yet. `lengths` is how long each one takes. */
export function startUpTo(plan: Plan, reached: number, time: number, lengths: readonly number[]): Plan {
  const cells = plan.cells.map((cell, index) => (index < reached && cell.start === Infinity ? { ...cell, start: time, end: time + lengths[index] } : cell));
  return { cells, duration: Math.max(0, ...cells.map(({ end }) => end)) };
}

const isBlank = (char: string) => !char.trim();

/** What every position shows at a moment. Call it once per REROLL_MS at most: each call draws new glyphs. */
export function readScramble({ cells }: Plan, time: number, random: Random): Shown[] {
  return cells.map((cell) => {
    if (time >= cell.end) return { ...cell, char: cell.to, state: 'settled' };
    if (time < cell.start) return { ...cell, char: cell.from, state: 'waiting' };
    if (isBlank(cell.from) && isBlank(cell.to)) return { ...cell, char: cell.to, state: 'settled' };
    return { ...cell, char: GLYPHS[Math.min(Math.floor(random() * GLYPHS.length), GLYPHS.length - 1)], state: 'resolving' };
  });
}

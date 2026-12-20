import { HEADLINE_TIMING, REROLL_MS, planScramble, readScramble, type Plan, type Shown } from '../../scramble/scramble';
import { createGlyphSheet, measurePhrase, type Box, type GlyphMask, type Mark, type Placed } from './glyphMask';

/** How long a finished phrase stays, in milliseconds. */
const HOLD_MS = 2600;
/** The first phrase waits for the first tube to strike. */
const START_DELAY_MS = 450;
const BLANK = ['', ''];

interface Options {
  heading: HTMLElement;
  section: HTMLElement;
  isMotionReduced: boolean;
}

const keyOf = ({ line, column }: { line: number; column: number }) => `${line}:${column}`;

/**
 * Cycles the headline through its phrases. Every phrase is real text in the page, laid out on top of the
 * others, so each character has a measured place before it is needed. Time only passes through advance().
 */
export function createHeadline({ heading, section, isMotionReduced }: Options) {
  const phrases = [...heading.querySelectorAll<HTMLElement>('[data-phrase]')];
  const texts = phrases.map((phrase) => [...phrase.children].map((line) => line.textContent ?? ''));
  const sheet = createGlyphSheet();

  let places: ReadonlyMap<string, Placed>[] = [];
  let previous = -1;
  let current = 0;
  let plan: Plan = planScramble(BLANK, texts[0], HEADLINE_TIMING, Math.random);
  let time = isMotionReduced ? plan.duration : -START_DELAY_MS;
  let shown: readonly Shown[] = readScramble(plan, time, Math.random);
  let isRunning = !isMotionReduced;

  const isResolving = () => time < plan.duration;
  const showPhrase = () => phrases.forEach((phrase, index) => phrase.toggleAttribute('data-shown', index === current));
  showPhrase();

  function place({ line, column, char, state, to }: Shown): Mark | null {
    const key = keyOf({ line, column });
    const [before, after] = [places[previous]?.get(key), places[current]?.get(key)];
    const cell = state === 'waiting' ? before : to.trim() ? after : before;
    return cell && char.trim() ? { ...cell, char, isResolving: state === 'resolving' } : null;
  }

  /** Old letters step aside as soon as the new text reaches them, because the two phrases are spaced differently. */
  function marks(): Mark[] {
    return [0, 1].flatMap((line) => {
      const cells = shown.filter((cell) => cell.line === line);
      const placed = cells.map((cell) => ({ state: cell.state, mark: place(cell) }));
      const reached = Math.max(0, ...placed.map(({ state, mark }) => (state !== 'waiting' && mark ? mark.left + mark.width : 0)));
      return placed.flatMap(({ state, mark }) => (mark && (state !== 'waiting' || mark.left >= reached) ? [mark] : []));
    });
  }

  return {
    /** Reads every phrase from the page and returns the box that holds them all, so nothing around it ever moves. */
    measure(): Box | null {
      const line = phrases[0]?.firstElementChild;
      if (!line) return null;
      const ascent = sheet.useFont(line);
      const measured = phrases.map((phrase) => measurePhrase(phrase, section, ascent));
      const inks = measured.flat().map(sheet.inkOf);
      if (!inks.length) return null;
      places = measured.map((cells) => new Map(cells.map((cell) => [keyOf(cell), cell])));
      const box = {
        left: Math.min(...inks.map(({ left }) => left)),
        top: Math.min(...inks.map(({ top }) => top)),
        right: Math.max(...inks.map(({ right }) => right)),
        bottom: Math.max(...inks.map(({ bottom }) => bottom)),
      };
      sheet.fit(box);
      return box;
    },
    draw: (): GlyphMask | null => sheet.draw(marks()),
    /** Lets time pass, and reports whether the letters look different now. */
    advance(elapsed: number): boolean {
      if (isMotionReduced) return false;
      if (!isResolving()) {
        if (!isRunning) return false;
        time += elapsed;
        if (time < plan.duration + HOLD_MS) return false;
        previous = current;
        current = (current + 1) % phrases.length;
        plan = planScramble(texts[previous], texts[current], HEADLINE_TIMING, Math.random);
        time = 0;
        showPhrase();
        return false;
      }
      const tick = Math.floor(time / REROLL_MS);
      time += elapsed;
      if (time < 0 || (Math.floor(time / REROLL_MS) === tick && isResolving())) return false;
      shown = readScramble(plan, time, Math.random);
      return true;
    },
    /** Switched off, it finishes the phrase it is on and stays there. */
    setRunning(next: boolean): void {
      isRunning = next;
      if (next && !isResolving()) time = plan.duration;
    },
    state: () => `${current + 1} ${isResolving() ? 'resolving' : 'held'}`,
  };
}

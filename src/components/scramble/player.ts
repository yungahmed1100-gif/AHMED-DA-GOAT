import { REROLL_MS, readScramble, type Plan, type Shown } from './scramble';

interface Player {
  /** The plan at a moment, in milliseconds since the start. It may still change, as when the scroll starts more letters. */
  planAt: (time: number) => Plan;
  onShow: (shown: readonly Shown[]) => void;
  onEnd: () => void;
  delay?: number;
}

/** Plays a plan frame by frame and shows new glyphs once per REROLL_MS. Returns a function that stops it. */
export function playScramble({ planAt, onShow, onEnd, delay = 0 }: Player): () => void {
  const began = performance.now() + delay;
  let tick = -Infinity;
  let frame = requestAnimationFrame(step);

  function step(now: number) {
    const time = now - began;
    const plan = planAt(time);
    if (time >= plan.duration) {
      onEnd();
      return;
    }
    const nextTick = Math.floor(time / REROLL_MS);
    // Between two scrolls nothing is resolving, and then there is nothing to draw.
    const isBusy = tick === -Infinity || plan.cells.some(({ start, end }) => time >= start && time < end + REROLL_MS * 2);
    if (nextTick !== tick && isBusy) onShow(readScramble(plan, time, Math.random));
    tick = nextTick;
    frame = requestAnimationFrame(step);
  }

  return () => cancelAnimationFrame(frame);
}

/** Shares of the full resolution. A device that cannot keep up works its way down. */
const LEVELS = [1, 0.75, 0.55] as const;
/** Milliseconds between two frames from which motion looks uneven. */
const TOO_SLOW = 26;
const SAMPLES = 10;
/** Quiet frames after which the scene may take its time and draw itself sharply once. */
const CALM_FRAMES = 14;

/**
 * Decides how finely to draw. While things move on a slow device it lowers the detail, and as soon as they
 * rest it asks for one sharp picture. `next` takes the time since the last frame and whether this one is heavy.
 */
export function createPace() {
  let level = 0;
  let times: readonly number[] = [];
  let calm = 0;
  let wasHeavy = false;

  return {
    next(elapsed: number, isHeavy: boolean): number {
      if (wasHeavy) times = [...times, elapsed].slice(-SAMPLES);
      wasHeavy = isHeavy;
      calm = isHeavy ? 0 : calm + 1;
      const isTooSlow = times.length === SAMPLES && times.reduce((sum, time) => sum + time, 0) / SAMPLES > TOO_SLOW;
      if (isTooSlow && level < LEVELS.length - 1) {
        level += 1;
        times = [];
      }
      return calm >= CALM_FRAMES ? 1 : LEVELS[level];
    },
  };
}

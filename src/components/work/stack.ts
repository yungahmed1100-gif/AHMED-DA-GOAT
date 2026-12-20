/**
 * The pile of project cards. Each card pins, holds still, and is then covered by the next one.
 * Lengths are in screen heights. `.stack-item` in styles/work.css repeats HOLD, so change them together.
 */
export const HOLD = 0.4;
const COVER = 1;
/** Screen heights a list item takes up: the card, the hold, and the time it takes to be covered. */
const ITEM = 1 + HOLD + COVER;

/** Cards pin only where a whole project fits on the screen, and never with reduced motion. */
export const STACK_QUERY = '(min-width: 360px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)';

const SUNK_SCALE = 0.93;
const SUNK_SHADE = 0.62;
const SUNK_LIGHT = 0.2;
/** Share of the cover after which nothing on the card is worth playing. */
export const HIDDEN_AT = 0.6;

const between = (from: number, to: number, share: number) => from + (to - from) * share;

/** How far the next card has come up, 0 to 1, from how far the list item has scrolled past the top of the screen. */
export function coverAt(progress: number, isLast: boolean): number {
  if (isLast) return 0;
  return Math.min(Math.max((progress * ITEM - HOLD) / COVER, 0), 1);
}

/** How a card looks while the next one slides over it. */
export function sinkLook(cover: number) {
  return { scale: between(1, SUNK_SCALE, cover), shade: between(0, SUNK_SHADE, cover), light: between(1, SUNK_LIGHT, cover) };
}

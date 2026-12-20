/**
 * The pile of project cards. Each card pins, holds still, and is then covered by the next one.
 * Lengths are in screen heights.
 */
const HOLD = 0.4;
/** A thumb has further to travel than a wheel, so on phones a card holds for less. */
const HOLD_ON_PHONES = 0.06;
const COVER = 1;

/** Screen heights a card holds still, before the next one comes. */
export const holdFor = (isPhone: boolean) => (isPhone ? HOLD_ON_PHONES : HOLD);

/** Screen heights a list item takes up: the card, the hold, and the time it takes to be covered. */
export const itemHeight = (hold: number) => 1 + hold + COVER;

/** Cards pin only where a whole project fits on the screen, and never with reduced motion. */
export const STACK_QUERY = '(min-width: 360px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)';

/** Below this width a card is laid out for a phone. */
export const PHONE_QUERY = '(max-width: 859px)';

const SUNK_SCALE = 0.93;
const SUNK_SHADE = 0.62;
const SUNK_LIGHT = 0.2;
/** Share of the cover after which nothing on the card is worth playing. */
export const HIDDEN_AT = 0.6;

const between = (from: number, to: number, share: number) => from + (to - from) * share;

/** How far the next card has come up, 0 to 1, from how far the list item has scrolled past the top of the screen. */
export function coverAt(progress: number, isLast: boolean, hold: number): number {
  if (isLast) return 0;
  return Math.min(Math.max((progress * itemHeight(hold) - hold) / COVER, 0), 1);
}

/** How a card looks while the next one slides over it. */
export function sinkLook(cover: number) {
  return { scale: between(1, SUNK_SCALE, cover), shade: between(0, SUNK_SHADE, cover), light: between(1, SUNK_LIGHT, cover) };
}

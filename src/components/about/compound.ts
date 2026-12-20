/** How sharply the line bends. More stays flat for longer. */
const GROWTH = 5;
const STEPS = 60;

/** Height of the line, 0 to 1, at a share of the way along. Flat for a long time, then steep. */
export const compound = (along: number) => Math.expm1(GROWTH * along) / Math.expm1(GROWTH);

/** The line as an SVG path in a box of 100 by 100, y down. */
export const curvePath = () =>
  Array.from({ length: STEPS + 1 }, (_, step) => step / STEPS)
    .map((along, step) => `${step ? 'L' : 'M'}${(along * 100).toFixed(2)} ${((1 - compound(along)) * 100).toFixed(2)}`)
    .join(' ');

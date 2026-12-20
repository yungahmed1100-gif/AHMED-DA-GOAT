import { layoutFor } from './fixtures.ts';
import type { Rect } from './scene';

/** Height of the figure, as a share of the hero. More than one: it runs off the lower edge. */
const FIGURE_SHARE = 1.3;
/** Where the hair starts in the picture of the figure, as a share of its height. */
const HAIR_TOP = 0.08;
/** Pixels the hair reaches up into the empty lower edge of the header. */
const HAIR_TUCK = 12;
/** From the end of the longest phrase to the middle of the face, as a share of the width of the figure. Half the head is 0.152, half the glasses 0.139. */
const TEXT_TO_FACE = 0.117;
/** Half the width the head needs when it turns, as a share of the figure. A shoulder may pass behind the panel, the head may not. */
const HEAD_HALF = 0.207;
/** Height of the eyes in the picture of the figure, as a share of it. */
const EYE_LINE = 0.376;

/** On upright phones, how much of the figure lies behind the copy, and where it starts to dissolve. */
const PHONE_TUCK = 0.2;
const PHONE_FADE = 0.6;
/** Pixels. A smaller figure would look lost. */
const PHONE_LEAST = 270;
/** On a phone on its side: the size of the figure, where its face is across the screen, and the room above its hair. */
const LOW_SHARE = 1.25;
const LOW_FACE = 0.73;
const LOW_TOP = 14;

/** Where everything beside the figure stands, in CSS pixels inside the hero. */
export interface Surroundings {
  width: number;
  height: number;
  headerBottom: number;
  /** Right end and lowest edge of the longest phrase. */
  textRight: number;
  textBottom: number;
  copyTop: number;
  panelLeft: number;
}

export interface FigurePlace {
  rect: Rect;
  /** Where the figure starts to dissolve, as a share of its height. */
  fade: number;
}

export function placeFigure(around: Surroundings, aspect: number): FigurePlace {
  const layout = layoutFor(around.width, around.height);
  if (layout === 'phone') return betweenTexts(around, aspect);
  return layout === 'low' ? besideTexts(around, aspect) : behindHeadline(around, aspect);
}

/** Upright phones: the hair touches the headline, or on the smallest ones passes behind it, and the jacket dissolves behind the copy. */
function betweenTexts({ width, textBottom, copyTop }: Surroundings, aspect: number): FigurePlace {
  const tall = Math.max((copyTop - textBottom) / (1 - HAIR_TOP - PHONE_TUCK), PHONE_LEAST);
  const top = copyTop + PHONE_TUCK * tall - tall;
  return { rect: { x: (width - tall * aspect) / 2, y: top, width: tall * aspect, height: tall }, fade: PHONE_FADE };
}

/** Phones on their side: the texts keep the left half, and the figure fills the right one from top to bottom. */
function besideTexts({ width, height }: Surroundings, aspect: number): FigurePlace {
  const tall = height * LOW_SHARE;
  const wide = tall * aspect;
  return { rect: { x: width * LOW_FACE - wide / 2, y: LOW_TOP - HAIR_TOP * tall, width: wide, height: tall }, fade: 0.82 };
}

/** The longest phrase reaches over the hair and the ear, never as far as the glasses. The panel covers only a shoulder. */
function behindHeadline({ height, headerBottom, textRight, panelLeft }: Surroundings, aspect: number): FigurePlace {
  const widest = (panelLeft - textRight) / (HEAD_HALF + TEXT_TO_FACE);
  const tall = Math.min(height * FIGURE_SHARE, widest / aspect);
  const wide = tall * aspect;
  const face = textRight + TEXT_TO_FACE * wide;
  const top = Math.max(headerBottom - HAIR_TUCK - HAIR_TOP * tall, height - tall);
  return { rect: { x: face - wide / 2, y: top, width: wide, height: tall }, fade: 0.82 };
}

/** The spot between the eyes. */
export const eyesOf = ({ x, y, width, height }: Rect) => ({ x: x + width / 2, y: y + height * EYE_LINE });

import { PHONE_WIDTH } from './fixtures.ts';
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

/** On phones the figure stands between the headline and the copy. Elsewhere it fills the height, behind the headline. */
export function placeFigure(around: Surroundings, aspect: number): FigurePlace {
  return around.width < PHONE_WIDTH ? betweenTexts(around, aspect) : behindHeadline(around, aspect);
}

function betweenTexts({ width, textBottom, copyTop }: Surroundings, aspect: number): FigurePlace {
  const top = textBottom + 10;
  const tall = copyTop + 6 - top;
  return { rect: { x: (width - tall * aspect) / 2, y: top, width: tall * aspect, height: tall }, fade: 0.68 };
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

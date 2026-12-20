export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One character where the browser laid it out, in CSS pixels relative to the section. */
export interface Placed {
  line: number;
  column: number;
  char: string;
  left: number;
  width: number;
  baseline: number;
}

/** A character to draw. A glyph that is still resolving is centred in the cell of the letter it becomes. */
export interface Mark {
  char: string;
  left: number;
  width: number;
  baseline: number;
  isResolving: boolean;
}

export interface GlyphMask {
  canvas: HTMLCanvasElement;
  /** The part of the section the mask covers, in CSS pixels. */
  area: Box;
}

const MIN_SCALE = 1.5;
const MAX_SCALE = 2;
/** Empty pixels round the letters, so reading past the edge of the mask always finds wall. */
const MARGIN = 14;
/** A glyph may be this much wider than its cell, or at least this share of the letter size. Wider ones are squeezed. */
const CELL_OVERHANG = 1.12;
const NARROWEST_GLYPH = 0.2;
// The wall shader reads red as the shape of a letter and green as "still resolving".
const EMPTY = '#000';
const SETTLED = '#f00';
const RESOLVING = '#ff0';

const fontOf = (element: Element) => {
  const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(element);
  return `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
};

/** Measures every character with a Range, so wrapping, kerning and letter-spacing all come from the real text. */
export function measurePhrase(phrase: Element, section: HTMLElement, ascent: number): Placed[] {
  const origin = section.getBoundingClientRect();
  const range = document.createRange();
  return [...phrase.children].flatMap((element, line) => {
    const node = element.firstChild;
    return [...(node?.textContent ?? '')].flatMap((char, column) => {
      if (!node || !char.trim()) return [];
      range.setStart(node, column);
      range.setEnd(node, column + 1);
      const { left, top, width } = range.getBoundingClientRect();
      return width ? [{ line, column, char, left: left - origin.left, width, baseline: top - origin.top + ascent }] : [];
    });
  });
}

/** One canvas, just large enough for the headline and reused for every frame of the decoding. */
export function createGlyphSheet() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: false });
  let area: Box = { left: 0, top: 0, right: 1, bottom: 1 };
  let font = '';
  let size = 0;

  return {
    /** Takes the font from the page. Returns how far the top of a line lies above its baseline. */
    useFont(element: Element): number {
      font = fontOf(element);
      size = Number.parseFloat(getComputedStyle(element).fontSize);
      if (!context) return 0;
      context.font = font;
      return context.measureText('H').fontBoundingBoxAscent;
    },
    inkOf({ char, left, baseline }: Placed): Box {
      if (!context) return { left, right: left, top: baseline, bottom: baseline };
      context.font = font;
      const ink = context.measureText(char);
      return { left: left - ink.actualBoundingBoxLeft, right: left + ink.actualBoundingBoxRight, top: baseline - ink.actualBoundingBoxAscent, bottom: baseline + ink.actualBoundingBoxDescent };
    },
    fit(box: Box): void {
      const scale = Math.min(Math.max(window.devicePixelRatio, MIN_SCALE), MAX_SCALE);
      area = { left: box.left - MARGIN, top: box.top - MARGIN, right: box.right + MARGIN, bottom: box.bottom + MARGIN };
      canvas.width = Math.max(1, Math.round((area.right - area.left) * scale));
      canvas.height = Math.max(1, Math.round((area.bottom - area.top) * scale));
    },
    draw(marks: readonly Mark[]): GlyphMask | null {
      if (!context) return null;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = EMPTY;
      context.fillRect(0, 0, canvas.width, canvas.height);
      const scale = canvas.width / (area.right - area.left);
      context.setTransform(scale, 0, 0, scale, -area.left * scale, -area.top * scale);
      context.font = font;
      context.textBaseline = 'alphabetic';
      for (const { char, left, width, baseline, isResolving } of marks) {
        context.fillStyle = isResolving ? RESOLVING : SETTLED;
        if (!isResolving) {
          context.fillText(char, left, baseline);
          continue;
        }
        const natural = context.measureText(char).width;
        const drawn = Math.min(natural, Math.max(width * CELL_OVERHANG, size * NARROWEST_GLYPH));
        context.fillText(char, left + (width - drawn) / 2, baseline, drawn);
      }
      return { canvas, area };
    },
  };
}

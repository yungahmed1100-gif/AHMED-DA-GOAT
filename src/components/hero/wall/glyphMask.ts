export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface GlyphMask {
  canvas: HTMLCanvasElement;
  /** Bounds of the letters in CSS pixels, relative to the section. */
  box: Box;
}

const MAX_TEXTURE_SIDE = 4096;
const MIN_SCALE = 1.5;
const MAX_SCALE = 2;

/**
 * Draws the headline, white on black, exactly where the browser laid it out. Each character is
 * measured with a Range, so wrapping, kerning and letter-spacing all come from the real text.
 */
export function drawGlyphMask(heading: HTMLElement, section: HTMLElement): GlyphMask | null {
  const origin = section.getBoundingClientRect();
  const wanted = Math.min(Math.max(window.devicePixelRatio, MIN_SCALE), MAX_SCALE);
  const scale = Math.min(wanted, MAX_TEXTURE_SIDE / Math.max(origin.width, origin.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(origin.width * scale));
  canvas.height = Math.max(1, Math.round(origin.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return null;

  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(canvas.width / origin.width, canvas.height / origin.height);
  context.fillStyle = '#fff';
  context.textBaseline = 'alphabetic';
  const style = getComputedStyle(heading);
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const ascent = context.measureText('H').fontBoundingBoxAscent;

  const range = document.createRange();
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const boxes: Box[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    for (let index = 0; index < text.length; index += 1) {
      if (!text[index].trim()) continue;
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      const rect = range.getBoundingClientRect();
      if (!rect.width) continue;
      const left = rect.left - origin.left;
      const baseline = rect.top - origin.top + ascent;
      context.fillText(text[index], left, baseline);
      const ink = context.measureText(text[index]);
      boxes.push({
        left: left - ink.actualBoundingBoxLeft,
        right: left + ink.actualBoundingBoxRight,
        top: baseline - ink.actualBoundingBoxAscent,
        bottom: baseline + ink.actualBoundingBoxDescent,
      });
    }
  }
  if (!boxes.length) return null;
  return {
    canvas,
    box: {
      left: Math.min(...boxes.map((box) => box.left)),
      top: Math.min(...boxes.map((box) => box.top)),
      right: Math.max(...boxes.map((box) => box.right)),
      bottom: Math.max(...boxes.map((box) => box.bottom)),
    },
  };
}

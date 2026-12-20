import type { Placement } from './fixtures';

/** Share of a bar at each end that turns it instead of moving it. */
const END_SHARE = 0.08;

interface Drag {
  pointer: number;
  index: number;
  isTurning: boolean;
  offsetX: number;
  offsetY: number;
}

interface Bars {
  /** The bar under a point, if one is lit there, and how far along it the point lies. */
  find: (x: number, y: number) => { index: number; along: number } | undefined;
  read: (index: number) => Placement;
  move: (index: number, next: Placement) => void;
}

const clamp = (value: number, high: number) => Math.min(Math.max(value, 0), high);

/** Lets the visitor pick up a bar and move it, or take its end and turn it. */
export function createDragging(canvas: HTMLCanvasElement, toSection: (event: PointerEvent) => { x: number; y: number }, bounds: () => { width: number; height: number }, bars: Bars) {
  let drag: Drag | null = null;

  function handleDown(event: PointerEvent) {
    if (event.button !== 0) return;
    const { x, y } = toSection(event);
    const hit = bars.find(x, y);
    if (!hit) return;
    event.preventDefault();
    const isStart = hit.along < END_SHARE;
    const isTurning = isStart || hit.along > 1 - END_SHARE;
    const centre = bars.read(hit.index);
    drag = {
      pointer: event.pointerId,
      index: hit.index,
      isTurning,
      offsetX: isTurning ? (isStart ? Math.PI : 0) : centre.x - x,
      offsetY: centre.y - y,
    };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
  }

  function handleMove(event: PointerEvent) {
    const { x, y } = toSection(event);
    if (!drag) {
      canvas.style.cursor = bars.find(x, y) ? 'grab' : '';
      return;
    }
    if (event.pointerId !== drag.pointer) return;
    const { index, isTurning, offsetX, offsetY } = drag;
    const placement = bars.read(index);
    const { width, height } = bounds();
    if (isTurning) bars.move(index, { ...placement, angle: Math.atan2(y - placement.y, x - placement.x) + offsetX });
    else bars.move(index, { ...placement, x: clamp(x + offsetX, width), y: clamp(y + offsetY, height) });
  }

  function handleUp(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    drag = null;
    canvas.style.cursor = '';
  }

  const listeners = [
    ['pointerdown', handleDown],
    ['pointermove', handleMove],
    ['pointerup', handleUp],
    ['pointercancel', handleUp],
  ] as const;
  listeners.forEach(([name, listener]) => canvas.addEventListener(name, listener));

  return {
    isActive: () => drag !== null,
    destroy: () => listeners.forEach(([name, listener]) => canvas.removeEventListener(name, listener)),
  };
}

const NOTCH = 120;
/** Trackpads report exactly this many wheel units per pixel. A notched wheel does not. */
const UNITS_PER_PIXEL = 3;

interface WheelReading {
  deltaY: number;
  deltaMode: number;
  /** Old but universal, except in Firefox, where notched wheels report lines through deltaMode. */
  wheelDeltaY?: number;
}

/** True for a mouse wheel that moves in steps. Trackpads already glide, so they keep the browser's own scrolling. */
export function isNotchedWheel({ deltaY, deltaMode, wheelDeltaY = 0 }: WheelReading): boolean {
  if (deltaMode !== 0) return true;
  return wheelDeltaY !== 0 && wheelDeltaY % NOTCH === 0 && wheelDeltaY !== -UNITS_PER_PIXEL * deltaY;
}

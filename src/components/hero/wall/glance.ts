import { FACING_FRONT, GLANCE, type Pose } from './pose.ts';

/**
 * What the figure does on its own where there is no cursor to follow: it gathers itself, then looks down, over
 * the glasses at the visitor with one blink, and back to the front. Then it rests, so the phone can too.
 * Times are in milliseconds.
 */
export const ROUND_MS = 10500;
const GATHER_AT = 700;
const GLANCE_AT = 1500;
const BLINK_AT = 3300;
const BACK_AT = 4700;
/** Chin up and a touch aside, the small move before a bigger one. */
const GATHER = { yaw: 3, pitch: -1.5 };
/** Closing is quicker than opening, as in life. */
const BLINK = { close: 70, shut: 40, open: 130 };

export interface Act {
  /** Where the head is heading. */
  target: Pose;
  /** How far the eyes are closed, 0 to 1. */
  blink: number;
}

export function blinkAt(time: number): number {
  const { close, shut, open } = BLINK;
  if (time <= 0 || time >= close + shut + open) return 0;
  if (time < close) return time / close;
  return time < close + shut ? 1 : 1 - (time - close - shut) / open;
}

export function actAt(time: number): Act {
  if (time < 0) return { target: FACING_FRONT, blink: 0 };
  const now = time % ROUND_MS;
  const side = Math.floor(time / ROUND_MS) % 2 ? -1 : 1;
  const blink = blinkAt(now - BLINK_AT);
  if (now < GATHER_AT || now >= BACK_AT) return { target: FACING_FRONT, blink };
  return { target: now < GLANCE_AT ? { ...GATHER, yaw: GATHER.yaw * side } : GLANCE, blink };
}

/** The start of the rest within a round. Someone who stops the movement sees the head finish on its way to the front. */
export const atRest = (time: number): number => Math.floor(Math.max(time, 0) / ROUND_MS) * ROUND_MS + BACK_AT;

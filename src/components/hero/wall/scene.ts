import type { Vec3 } from './fixtures';
import type { Pose, Share } from './pose';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One entry per fixture, flattened for uniform arrays. */
export interface Lights {
  a: readonly Vec3[];
  b: readonly Vec3[];
  aim: readonly Vec3[];
  wash: readonly Vec3[];
  tube: readonly Vec3[];
  /** For a tube that is starting: how far in from its ends it is lit, and how much the ends glow. */
  start: readonly (readonly [spread: number, ember: number])[];
  /** Overall level, 0 to about 1. */
  glow: number;
}

export interface FigurePose {
  rect: Rect;
  /** Where the head is looking. */
  look: Pose;
  /** The views that show it, and how much of each. */
  shares: readonly Share[];
  /** Where the figure starts to dissolve, as a share of its height. 1 keeps it whole. */
  fade: number;
}

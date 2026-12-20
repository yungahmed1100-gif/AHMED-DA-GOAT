/**
 * How the head moves on the neck, and which rendered poses to mix for any direction it can look in.
 * The geometry repeats tools/figure/headpose.py: 1 is 35 cm, z is up and the face looks along -y.
 */
export interface Pose {
  /** Degrees, positive looks to the visitor's right. */
  yaw: number;
  /** Degrees, positive looks down. */
  pitch: number;
}

export interface Share {
  view: number;
  weight: number;
}

const YAWS = [-28, -14, 0, 14, 28];
const PITCHES = [-14, 0, 14];
export const VIEWS: readonly Pose[] = YAWS.flatMap((yaw) => PITCHES.map((pitch) => ({ yaw, pitch })));
export const FRONT = VIEWS.findIndex(({ yaw, pitch }) => yaw === 0 && pitch === 0);
export const FACING_FRONT: Pose = { yaw: 0, pitch: 0 };

const MAX_YAW = 28;
const MAX_PITCH = 14;
/** Two views are mixed only in this middle part of the way between them, so thin things like the glasses never show twice for long. */
const MIX_BAND = 0.12;
const NEGLIGIBLE = 0.004;
/** Degrees a view can be bent on its own before it looks stretched. */
const MAX_BEND = 12;
const HOLD_BACK_STEPS = 12;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const eased = (value: number) => value * value * (3 - 2 * value);

/**
 * The pose that looks at a point, given its distance from the face across and down the screen and how
 * far away the screen seems. It flattens out towards the limits, so the head never stops with a jolt.
 */
export function poseTowards(across: number, down: number, distance: number): Pose {
  const bend = (value: number) => value / Math.sqrt(1 + value * value);
  return { yaw: bend(across / distance) * MAX_YAW, pitch: bend(down / distance) * MAX_PITCH };
}

/** Moves a share of the way from one pose to another. */
export const blendPose = (from: Pose, to: Pose, share: number): Pose => ({
  yaw: from.yaw + (to.yaw - from.yaw) * share,
  pitch: from.pitch + (to.pitch - from.pitch) * share,
});

export const poseGap = (one: Pose, other: Pose): number => Math.hypot(one.yaw - other.yaw, one.pitch - other.pitch);

/** A head in motion. `lead` runs after the target and `look` runs after `lead`, so it starts as gently as it stops. */
export interface Motion {
  lead: Pose;
  look: Pose;
}

export function advance({ lead, look }: Motion, target: Pose, elapsedMs: number, easeMs: number): Motion {
  const share = 1 - Math.exp(-elapsedMs / easeMs);
  const nextLead = blendPose(lead, target, share);
  return { lead: nextLead, look: blendPose(look, nextLead, share) };
}

/** The nearest rows first, so a head that can only turn a little still turns the right way. */
export function loadOrder(): number[] {
  const reach = ({ yaw, pitch }: Pose) => Math.abs(yaw) / MAX_YAW + Math.abs(pitch) / MAX_PITCH / 2;
  return VIEWS.map((_, index) => index).sort((one, other) => reach(VIEWS[one]) - reach(VIEWS[other]));
}

/** The pose itself once its views have arrived. Until then, as far towards it as the loaded views can go. */
export function reachable(pose: Pose, isLoaded: (view: number) => boolean): Pose {
  for (let step = HOLD_BACK_STEPS; step > 0; step -= 1) {
    const held = { yaw: (pose.yaw * step) / HOLD_BACK_STEPS, pitch: (pose.pitch * step) / HOLD_BACK_STEPS };
    const isFine = sharesFor(held, isLoaded).every(({ view }) => Math.hypot(VIEWS[view].yaw - held.yaw, VIEWS[view].pitch - held.pitch) <= MAX_BEND);
    if (isFine) return held;
  }
  return FACING_FRONT;
}

function alongAxis(value: number, stops: readonly number[]): readonly (readonly [stop: number, weight: number])[] {
  const held = clamp(value, stops[0], stops[stops.length - 1]);
  const upper = Math.max(stops.findIndex((stop) => stop >= held), 1);
  const way = (held - stops[upper - 1]) / (stops[upper] - stops[upper - 1]);
  const mix = eased(clamp((way - 0.5) / MIX_BAND + 0.5, 0, 1));
  return [[stops[upper - 1], 1 - mix], [stops[upper], mix]];
}

/** Up to four views and how much of each. Views that have not arrived yet hand their share to the nearest one that has. */
export function sharesFor({ yaw, pitch }: Pose, isLoaded: (view: number) => boolean): Share[] {
  const wanted = alongAxis(yaw, YAWS).flatMap(([y, one]) => alongAxis(pitch, PITCHES).map(([p, other]) => ({ yaw: y, pitch: p, weight: one * other })));
  const totals = new Map<number, number>();
  for (const { yaw: y, pitch: p, weight } of wanted) {
    if (weight < NEGLIGIBLE) continue;
    const exact = VIEWS.findIndex((view) => view.yaw === y && view.pitch === p);
    const view = isLoaded(exact) ? exact : nearestLoaded({ yaw: y, pitch: p }, isLoaded);
    totals.set(view, (totals.get(view) ?? 0) + weight);
  }
  const sum = [...totals.values()].reduce((total, weight) => total + weight, 0);
  return [...totals].map(([view, weight]) => ({ view, weight: weight / sum }));
}

function nearestLoaded({ yaw, pitch }: Pose, isLoaded: (view: number) => boolean): number {
  const distance = (view: Pose) => Math.hypot(view.yaw - yaw, view.pitch - pitch);
  return VIEWS.reduce((best, view, index) => (isLoaded(index) && distance(view) < distance(VIEWS[best]) ? index : best), FRONT);
}

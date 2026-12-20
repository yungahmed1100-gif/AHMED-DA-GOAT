import type { Pose } from './pose';

/**
 * Where every point of a rendered view sits when the head faces front. Mirrors tools/figure/headpose.py
 * and the camera in headturn.py: 1 is 35 cm, z is up and the face looks along -y.
 */
export const GRID_COLUMNS = 257;
export const GRID_ROWS = 221;
/** x, y, z at rest, the share of the turn the point takes, then its place in the picture. */
export const VALUES_PER_POINT = 6;

export const PIVOT = [0, 0.1, 0.7] as const;
export const CAMERA = { y: -3.02, z: 0.95, distance: 3, middle: 0.835, tall: 1.27, aspect: 1280 / 1096 } as const;
const NECK = [0.5, 0.76] as const;
const TILT = 0.45;
const DEPTH = [2.3, 3.7] as const;
const ROUNDS = 14;

type Point = readonly [x: number, y: number, z: number];

/** 0 for the shoulders, 1 for the head. */
export function shareOf([, y, z]: Point): number {
  const t = Math.min(Math.max((z - TILT * (y - 0.05) - NECK[0]) / (NECK[1] - NECK[0]), 0), 1);
  return t * t * (3 - 2 * t);
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function turned(rest: Point, pose: Pose): Point {
  const share = shareOf(rest);
  const [a, b] = [radians(pose.yaw) * share, radians(pose.pitch) * share];
  const [x, y, z] = [rest[0] - PIVOT[0], rest[1] - PIVOT[1], rest[2] - PIVOT[2]];
  const [tiltedY, tiltedZ] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)];
  return [x * Math.cos(a) - tiltedY * Math.sin(a) + PIVOT[0], x * Math.sin(a) + tiltedY * Math.cos(a) + PIVOT[1], tiltedZ + PIVOT[2]];
}

/** Undoes the turn. How far a point turned depends on where it rests, so this closes in on the answer. */
export function unturned(seen: Point, pose: Pose): Point {
  let rest = seen;
  const [x, y, z] = [seen[0] - PIVOT[0], seen[1] - PIVOT[1], seen[2] - PIVOT[2]];
  for (let round = 0; round < ROUNDS; round += 1) {
    const share = shareOf(rest);
    const [a, b] = [radians(pose.yaw) * share, radians(pose.pitch) * share];
    const [level, ahead] = [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
    rest = [level + PIVOT[0], ahead * Math.cos(b) + z * Math.sin(b) + PIVOT[1], -ahead * Math.sin(b) + z * Math.cos(b) + PIVOT[2]];
  }
  return rest;
}

/** A place in the picture (0 to 1, down from the top) and its distance, back to a point in space. */
export function seenAt(across: number, down: number, distance: number): Point {
  const scale = distance / CAMERA.distance;
  return [
    (across - 0.5) * CAMERA.tall * CAMERA.aspect * scale,
    distance + CAMERA.y,
    ((0.5 - down) * CAMERA.tall + CAMERA.middle - CAMERA.z) * scale + CAMERA.z,
  ];
}

/** The way back: where in the picture a point shows. The vertex shader does the same. */
export function shownAt([x, y, z]: Point): readonly [across: number, down: number] {
  const scale = CAMERA.distance / (y - CAMERA.y);
  return [0.5 + (x * scale) / (CAMERA.tall * CAMERA.aspect), 0.5 - ((z - CAMERA.z) * scale - (CAMERA.middle - CAMERA.z)) / CAMERA.tall];
}

export function restingShape(depth: Uint16Array, pose: Pose): Float32Array<ArrayBuffer> {
  if (depth.length !== GRID_COLUMNS * GRID_ROWS) throw new Error(`Expected ${GRID_COLUMNS * GRID_ROWS} depths, got ${depth.length}`);
  const shape = new Float32Array(depth.length * VALUES_PER_POINT);
  depth.forEach((value, index) => {
    const across = (index % GRID_COLUMNS) / (GRID_COLUMNS - 1);
    const down = Math.floor(index / GRID_COLUMNS) / (GRID_ROWS - 1);
    const rest = unturned(seenAt(across, down, DEPTH[0] + (value / 65535) * (DEPTH[1] - DEPTH[0])), pose);
    shape.set([...rest, shareOf(rest), across, down], index * VALUES_PER_POINT);
  });
  return shape;
}

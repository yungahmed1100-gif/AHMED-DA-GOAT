import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRID_COLUMNS, GRID_ROWS, VALUES_PER_POINT, restingShape, seenAt, shareOf, shownAt, turned, unturned } from './shape.ts';

const near = (one: readonly number[], other: readonly number[], within: number) => one.forEach((value, index) => assert.ok(Math.abs(value - other[index]) < within, `${one} is not ${other}`));

test('the head takes the whole turn and the shoulders none of it', () => {
  assert.equal(shareOf([0, -0.2, 1]), 1);
  assert.equal(shareOf([0.5, 0.1, 0.45]), 0);
});

test('looking right moves the nose right, looking down moves it down', () => {
  const nose = [0, -0.29, 0.89] as const;
  assert.ok(turned(nose, { yaw: 20, pitch: 0 })[0] > 0.1);
  assert.ok(turned(nose, { yaw: 0, pitch: 12 })[2] < nose[2] - 0.05);
});

test('undoing a turn leads back to the start, on the face and on the neck', () => {
  const pose = { yaw: 28, pitch: -14 };
  for (const rest of [[0, -0.29, 0.89], [0.2, 0.06, 0.9], [0.1, 0.02, 0.6], [0, 0.1, 1.35]] as const) near(unturned(turned(rest, pose), pose), rest, 0.004);
});

test('a place in the picture and back is the same place', () => {
  near(shownAt(seenAt(0.31, 0.72, 2.9)), [0.31, 0.72], 1e-9);
});

test('drawn in the pose it was rendered in, every point stays where it is', () => {
  const pose = { yaw: 14, pitch: 14 };
  const shape = restingShape(new Uint16Array(GRID_COLUMNS * GRID_ROWS).fill(24000), pose);
  for (let index = 0; index < GRID_COLUMNS * GRID_ROWS; index += 97) {
    const [x, y, z, , across, down] = shape.subarray(index * VALUES_PER_POINT, (index + 1) * VALUES_PER_POINT);
    near(shownAt(turned([x, y, z], pose)), [across, down], 0.004);
  }
});

test('a broken download is refused', () => {
  assert.throws(() => restingShape(new Uint16Array(10), { yaw: 0, pitch: 0 }), /Expected/);
});

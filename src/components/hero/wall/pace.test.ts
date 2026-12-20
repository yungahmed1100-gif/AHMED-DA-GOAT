import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPace } from './pace.ts';

const run = (pace: ReturnType<typeof createPace>, frames: number, elapsed: number, isHeavy: boolean) =>
  Array.from({ length: frames }, () => pace.next(elapsed, isHeavy)).at(-1);

test('a device that keeps up always draws at full detail', () => {
  assert.equal(run(createPace(), 200, 16.7, true), 1);
});

test('a slow device draws less while things move, and sharply once they rest', () => {
  const pace = createPace();
  assert.ok(Number(run(pace, 12, 40, true)) < 1);
  assert.ok(Number(run(pace, 5, 16.7, false)) < 1, 'a short pause changes nothing');
  assert.equal(run(pace, 20, 16.7, false), 1);
  assert.ok(Number(run(pace, 1, 16.7, true)) < 1, 'it remembers what the device can do');
});

test('a single slow frame changes nothing', () => {
  const pace = createPace();
  run(pace, 20, 16.7, true);
  assert.equal(pace.next(90, true), 1);
});

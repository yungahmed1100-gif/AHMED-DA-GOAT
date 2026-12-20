import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isNotchedWheel } from './wheel.ts';

test('a stepped mouse wheel glides, on Windows, macOS and Firefox', () => {
  assert.equal(isNotchedWheel({ deltaY: 100, deltaMode: 0, wheelDeltaY: -120 }), true);
  assert.equal(isNotchedWheel({ deltaY: 4.000244140625, deltaMode: 0, wheelDeltaY: -120 }), true);
  assert.equal(isNotchedWheel({ deltaY: 3, deltaMode: 1 }), true);
});

test('a trackpad keeps its own scrolling, even when a step happens to equal a notch', () => {
  assert.equal(isNotchedWheel({ deltaY: 7, deltaMode: 0, wheelDeltaY: -21 }), false);
  assert.equal(isNotchedWheel({ deltaY: 40, deltaMode: 0, wheelDeltaY: -120 }), false);
  assert.equal(isNotchedWheel({ deltaY: 0, deltaMode: 0, wheelDeltaY: 0 }), false);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIXTURES, PHONE_WIDTH, defaultPlacements, nearestOnBar, strikeLevel, toSegment } from './fixtures.ts';

const DESKTOP = { width: 1440, height: 900, headerBottom: 84, lettersTop: 425, panelTop: 518 };
const SHORT = { width: 1024, height: 768, headerBottom: 84, lettersTop: 344, panelTop: 386 };
const PHONE = { width: 390, height: 1300, headerBottom: 76, lettersTop: 160, panelTop: 950 };

const ends = (input: typeof DESKTOP, index: number) => toSegment(defaultPlacements(input)[index], FIXTURES[index]);

test('a striking tube jumps between levels and then holds', () => {
  assert.equal(strikeLevel(0), 0);
  assert.equal(strikeLevel(0.06), 1);
  assert.equal(strikeLevel(0.15), 0);
  assert.equal(strikeLevel(0.5), 0.3);
  assert.equal(strikeLevel(5), 1);
});

test('each bar throws its light the way it is named', () => {
  assert.ok(ends(DESKTOP, 0).aim[1] > 0.7, 'the washer washes down');
  assert.ok(ends(DESKTOP, 1).aim[0] < -0.7, 'the grazer rakes left');
  assert.ok(ends(DESKTOP, 2).aim[1] < -0.7, 'the uplight points up');
  for (const index of [0, 1, 2]) assert.ok(ends(DESKTOP, index).aim[2] < 0, 'all tip into the wall');
});

test('the washer hangs between the header and the letters on wide screens', () => {
  for (const input of [DESKTOP, SHORT]) {
    const { a, b } = ends(input, 0);
    assert.ok(Math.min(a[1], b[1]) >= input.headerBottom + 30);
    assert.ok(Math.max(a[1], b[1]) < input.lettersTop);
  }
});

test('the grazer stops above the control panel', () => {
  for (const input of [DESKTOP, SHORT]) {
    const { a, b } = ends(input, 1);
    assert.ok(Math.max(a[1], b[1]) < input.panelTop);
  }
});

test('phone bars stay on screen and above the letters', () => {
  assert.ok(PHONE.width < PHONE_WIDTH);
  const { a, b } = ends(PHONE, 0);
  assert.ok(Math.max(a[1], b[1]) < PHONE.lettersTop);
  for (const index of [0, 1, 2]) {
    const bar = ends(PHONE, index);
    for (const [x, y] of [bar.a, bar.b]) assert.ok(x >= 0 && x <= PHONE.width && y >= 0 && y <= PHONE.height);
  }
});

test('finds the nearest spot on a bar, including past its ends', () => {
  const bar = toSegment({ x: 100, y: 50, length: 100, angle: 0 }, FIXTURES[0]);
  assert.deepEqual(nearestOnBar(100, 60, bar), { along: 0.5, distance: 10 });
  assert.deepEqual(nearestOnBar(30, 50, bar), { along: 0, distance: 20 });
});

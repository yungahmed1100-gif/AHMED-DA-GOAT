import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIXTURES, STRIKE_SECONDS, defaultPlacements, layoutFor, nearestOnBar, strikeLevel, toSegment } from './fixtures.ts';

const DESKTOP = { width: 1440, height: 900, headerBottom: 84, lettersTop: 425, panelTop: 518 };
const SHORT = { width: 1024, height: 768, headerBottom: 84, lettersTop: 344, panelTop: 386 };
const PHONE = { width: 390, height: 844, headerBottom: 76, lettersTop: 140, panelTop: 500 };
const SIDEWAYS = { width: 844, height: 390, headerBottom: 60, lettersTop: 86, panelTop: 100 };

const ends = (input: typeof DESKTOP, index: number) => toSegment(defaultPlacements(input)[index], FIXTURES[index]);

test('a starting tube flashes, catches, dips and is fully on after 2.2 seconds', () => {
  assert.equal(strikeLevel(-1), 0);
  assert.equal(strikeLevel(0), 0);
  assert.equal(strikeLevel(0.08), 0.5);
  assert.ok(strikeLevel(0.4) < 0.01, 'it goes dark between two flashes');
  assert.ok(strikeLevel(1.2) > 0.55 && strikeLevel(1.2) < 0.7, 'it catches at part of its power');
  assert.ok(strikeLevel(1.57) < strikeLevel(1.5), 'it dips once');
  assert.ok(strikeLevel(2) < 1);
  assert.equal(strikeLevel(STRIKE_SECONDS), 1);
});

test('both tubes are on about 2.5 seconds after loading', () => {
  for (const { strikeDelay } of FIXTURES.filter(({ isOnByDefault }) => isOnByDefault)) {
    const full = strikeDelay + STRIKE_SECONDS;
    assert.ok(full > 2.2 && full < 2.8, `${full}`);
  }
});

test('the tubes together never flash more than three times in a second', () => {
  const step = 0.005;
  const delays = FIXTURES.filter(({ isOnByDefault }) => isOnByDefault).map(({ strikeDelay }) => strikeDelay);
  const light = Array.from({ length: 800 }, (_, index) => delays.reduce((sum, delay) => sum + strikeLevel(index * step - delay), 0) / delays.length);
  // A flash is a rise of a tenth of full light after a fall of as much.
  let [low, high, isRising] = [0, 0, false];
  const flashes: number[] = [];
  light.forEach((level, index) => {
    if (isRising) high = Math.max(high, level);
    else low = Math.min(low, level);
    if (!isRising && level > low + 0.1) [isRising, high] = [(flashes.push(index * step), true), level];
    else if (isRising && level < high - 0.1) [isRising, low] = [false, level];
  });
  for (const start of flashes) assert.ok(flashes.filter((at) => at >= start && at < start + 1).length <= 3, flashes.join(' '));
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

test('phone bars stay on screen and above the letters, upright and on its side', () => {
  for (const input of [PHONE, SIDEWAYS]) {
    const { a, b } = ends(input, 0);
    assert.ok(Math.max(a[1], b[1]) < input.lettersTop);
    for (const index of [0, 1, 2]) {
      const bar = ends(input, index);
      for (const [x, y] of [bar.a, bar.b]) assert.ok(x >= 0 && x <= input.width && y >= 0 && y <= input.height);
    }
  }
});

test('tells the three layouts apart', () => {
  assert.equal(layoutFor(390, 844), 'phone');
  assert.equal(layoutFor(768, 1024), 'phone');
  assert.equal(layoutFor(932, 430), 'low');
  assert.equal(layoutFor(1024, 768), 'desk');
});

test('finds the nearest spot on a bar, including past its ends', () => {
  const bar = toSegment({ x: 100, y: 50, length: 100, angle: 0 }, FIXTURES[0]);
  assert.deepEqual(nearestOnBar(100, 60, bar), { along: 0.5, distance: 10 });
  assert.deepEqual(nearestOnBar(30, 50, bar), { along: 0, distance: 20 });
});

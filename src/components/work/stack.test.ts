import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOLD, coverAt, sinkLook } from './stack.ts';

const ITEM = 2 + HOLD;

test('a card holds still before the next one starts to cover it', () => {
  assert.equal(coverAt(0, false), 0);
  assert.equal(coverAt(HOLD / ITEM, false), 0);
  assert.ok(coverAt((HOLD + 0.1) / ITEM, false) > 0.09);
});

test('the card is half covered half a screen later, and fully covered after a whole one', () => {
  assert.ok(Math.abs(coverAt((HOLD + 0.5) / ITEM, false) - 0.5) < 1e-9);
  assert.equal(coverAt((HOLD + 1) / ITEM, false), 1);
  assert.equal(coverAt(1, false), 1);
});

test('nothing covers the last card', () => {
  assert.equal(coverAt(0.9, true), 0);
});

test('a card at rest is untouched, and it only ever sinks and darkens from there', () => {
  assert.deepEqual(sinkLook(0), { scale: 1, shade: 0, light: 1 });
  const [half, full] = [sinkLook(0.5), sinkLook(1)];
  assert.ok(full.scale < half.scale && half.scale < 1);
  assert.ok(full.shade > half.shade && half.shade > 0);
  assert.ok(full.light < half.light && full.light > 0);
});

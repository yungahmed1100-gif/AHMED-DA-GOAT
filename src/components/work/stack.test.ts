import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coverAt, holdFor, itemHeight, sinkLook } from './stack.ts';

for (const [device, isPhone] of [['wide screens', false], ['phones', true]] as const) {
  const hold = holdFor(isPhone);
  const cover = (screens: number) => coverAt(screens / itemHeight(hold), false, hold);

  test(`on ${device} a card holds still before the next one starts to cover it`, () => {
    assert.equal(cover(0), 0);
    assert.ok(cover(hold) < 1e-9);
    assert.ok(cover(hold + 0.1) > 0.09);
  });

  test(`on ${device} the card is half covered half a screen later, and fully covered after a whole one`, () => {
    assert.ok(Math.abs(cover(hold + 0.5) - 0.5) < 1e-9);
    assert.equal(cover(hold + 1.001), 1);
    assert.equal(cover(itemHeight(hold)), 1);
  });
}

test('nothing covers the last card', () => {
  assert.equal(coverAt(0.9, true, holdFor(false)), 0);
});

test('a card at rest is untouched, and it only ever sinks and darkens from there', () => {
  assert.deepEqual(sinkLook(0), { scale: 1, shade: 0, light: 1 });
  const [half, full] = [sinkLook(0.5), sinkLook(1)];
  assert.ok(full.scale < half.scale && half.scale < 1);
  assert.ok(full.shade > half.shade && half.shade > 0);
  assert.ok(full.light < half.light && full.light > 0);
});

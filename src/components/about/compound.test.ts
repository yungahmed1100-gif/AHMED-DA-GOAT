import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compound, curvePath } from './compound.ts';

test('the line starts at nothing, ends at everything, and never falls', () => {
  assert.equal(compound(0), 0);
  assert.equal(compound(1), 1);
  for (let along = 0.01; along <= 1; along += 0.01) assert.ok(compound(along) > compound(along - 0.01));
});

test('it is still nearly flat halfway, and gains most of its height in the last quarter', () => {
  assert.ok(compound(0.5) < 0.1);
  assert.ok(compound(1) - compound(0.75) > 0.6);
});

test('the path runs from the lower left to the upper right corner', () => {
  assert.ok(curvePath().startsWith('M0.00 100.00'));
  assert.ok(curvePath().endsWith('L100.00 0.00'));
});

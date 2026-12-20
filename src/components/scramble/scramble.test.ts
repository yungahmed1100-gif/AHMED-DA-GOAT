import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GLYPHS, HEADLINE_TIMING, MENU_TIMING, holdPlan, planScramble, proseTiming, readScramble, startUpTo, type Shown } from './scramble.ts';

/** Repeatable numbers between 0 and 1. */
const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const linesOf = (shown: Shown[]) => [0, 1].map((line) => shown.filter((cell) => cell.line === line).map(({ char }) => char).join(''));
const A = ['It’s', 'AHMED.'];
const B = ['Ideas in,', 'systems out.'];

test('it starts as the old text and always ends on exactly the new one', () => {
  for (const [from, to] of [[A, B], [B, A], [['', ''], A], [A, A]]) {
    const plan = planScramble(from, to, HEADLINE_TIMING, seeded());
    assert.deepEqual(linesOf(readScramble(plan, -1, seeded())), from);
    assert.deepEqual(linesOf(readScramble(plan, plan.duration, seeded())), to);
  }
});

test('characters resolve from left to right, across both lines as one sequence', () => {
  const { cells } = planScramble(A, B, HEADLINE_TIMING, () => 0.5);
  cells.slice(1).forEach((cell, index) => assert.ok(cell.start > cells[index].start));
  assert.equal(cells.length, B.join('').length);
  assert.equal(cells.find(({ line }) => line === 1)?.start, 9 * 28 + 60);
});

test('every start and end stays inside the given timing', () => {
  for (const timing of [HEADLINE_TIMING, MENU_TIMING]) {
    planScramble(A, B, timing, seeded(7)).cells.forEach(({ start, end }, index) => {
      assert.ok(start >= index * timing.step && start <= index * timing.step + timing.startJitter);
      assert.ok(end - start >= timing.length && end - start <= timing.length + timing.lengthJitter);
    });
  }
});

test('only resolving characters show a glyph from the set', () => {
  const plan = planScramble(A, B, HEADLINE_TIMING, seeded(3));
  for (let time = 0; time < plan.duration; time += 50) {
    for (const { char, state, from, to } of readScramble(plan, time, seeded(time + 1))) {
      if (state === 'resolving') assert.ok(GLYPHS.includes(char));
      else assert.ok(char === from || char === to);
    }
  }
});

test('a space in both texts never turns into a glyph', () => {
  const plan = planScramble(['a b'], ['c d'], HEADLINE_TIMING, seeded());
  for (let time = 0; time < plan.duration; time += 20) assert.equal(readScramble(plan, time, seeded(time + 1))[1].char, ' ');
});

test('scrolled text starts only as far as the reader has come, and never starts a letter twice', () => {
  const plan = planScramble(['abcdef'], ['abcdef'], HEADLINE_TIMING, seeded());
  const lengths = plan.cells.map(({ start, end }) => end - start);
  const some = startUpTo(holdPlan(plan), 3, 1000, lengths);
  assert.deepEqual(some.cells.map(({ start }) => start === 1000), [true, true, true, false, false, false]);
  assert.equal(some.duration, Infinity);
  const all = startUpTo(some, 6, 2000, lengths);
  assert.deepEqual(all.cells.map(({ start }) => start), [1000, 1000, 1000, 2000, 2000, 2000]);
  assert.ok(readScramble(all, all.duration, seeded()).every(({ state }) => state === 'settled'));
});

test('a paragraph decodes in about the time of a short line', () => {
  for (const length of [5, 50, 400]) assert.ok(proseTiming(length).step * length <= 1300);
});

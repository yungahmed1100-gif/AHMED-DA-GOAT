import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eyesOf, placeFigure, type Surroundings } from './placement.ts';

const ASPECT = 1280 / 1096;
const LAPTOP: Surroundings = { width: 1441, height: 795, headerBottom: 88, textRight: 600, textBottom: 595, copyTop: 605, panelLeft: 1133 };
const SMALL: Surroundings = { width: 1024, height: 768, headerBottom: 88, textRight: 430, textBottom: 535, copyTop: 548, panelLeft: 716 };
const PHONE: Surroundings = { width: 390, height: 1270, headerBottom: 80, textRight: 250, textBottom: 328, copyTop: 660, panelLeft: 20 };

test('the figure fills the hero from the header to past its lower edge', () => {
  for (const around of [LAPTOP, SMALL]) {
    const { rect } = placeFigure(around, ASPECT);
    assert.ok(rect.y + rect.height >= around.height);
    assert.ok(rect.y + rect.height * 0.08 >= around.headerBottom - 13, 'the hair stays out of the menu');
  }
});

test('the longest phrase crosses the hair, never the middle of the glasses, and the head clears the panel', () => {
  for (const around of [LAPTOP, SMALL]) {
    const { rect } = placeFigure(around, ASPECT);
    const { x } = eyesOf(rect);
    assert.ok(x - 0.152 * rect.width < around.textRight, 'the text reaches the hair');
    assert.ok(x - 0.11 * rect.width > around.textRight, 'the text stops at the rim of the glasses');
    assert.ok(x + 0.207 * rect.width <= around.panelLeft + 0.5);
  }
});

test('on a phone the figure stands in the middle, between the headline and the copy', () => {
  const { rect } = placeFigure(PHONE, ASPECT);
  assert.equal(eyesOf(rect).x, PHONE.width / 2);
  assert.ok(rect.y > PHONE.textBottom && rect.y + rect.height <= PHONE.copyTop + 6);
});

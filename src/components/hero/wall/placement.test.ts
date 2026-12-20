import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eyesOf, placeFigure, type Surroundings } from './placement.ts';

const ASPECT = 1280 / 1096;
const LAPTOP: Surroundings = { width: 1441, height: 795, headerBottom: 88, textRight: 600, textBottom: 595, copyTop: 605, panelLeft: 1133 };
const SMALL: Surroundings = { width: 1024, height: 768, headerBottom: 88, textRight: 430, textBottom: 535, copyTop: 548, panelLeft: 716 };
const PHONE: Surroundings = { width: 390, height: 844, headerBottom: 76, textRight: 350, textBottom: 300, copyTop: 630, panelLeft: 12 };
const SIDEWAYS: Surroundings = { width: 844, height: 390, headerBottom: 60, textRight: 290, textBottom: 215, copyTop: 225, panelLeft: 12 };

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

test('on a phone the head stands in the middle, clear of the headline and the copy', () => {
  const { rect, fade } = placeFigure(PHONE, ASPECT);
  assert.equal(eyesOf(rect).x, PHONE.width / 2);
  assert.ok(rect.y + rect.height * 0.08 >= PHONE.textBottom - 0.5, 'the hair starts below the headline');
  assert.ok(rect.y + rect.height * 0.55 < PHONE.copyTop, 'the chin is above the copy');
  assert.ok(rect.y + rect.height * fade < PHONE.copyTop, 'the jacket dissolves before the copy');
});

test('on its side the head is right of the texts and fully on screen', () => {
  const { rect } = placeFigure(SIDEWAYS, ASPECT);
  const { x } = eyesOf(rect);
  assert.ok(x - 0.152 * rect.width > SIDEWAYS.width * 0.5);
  assert.ok(x + 0.207 * rect.width < SIDEWAYS.width);
  assert.ok(rect.y + rect.height * 0.08 >= 0 && rect.y + rect.height >= SIDEWAYS.height);
});

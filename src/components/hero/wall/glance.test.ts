import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROUND_MS, actAt, atRest, blinkAt } from './glance.ts';
import { FACING_FRONT, FRONT, GLANCE, GLANCE_VIEW, GLANCE_VIEWS, SHUT_VIEW, advance, glanceShares, poseGap } from './pose.ts';

const STEP = 10;
const round = Array.from({ length: ROUND_MS / STEP }, (_, step) => ({ time: step * STEP, ...actAt(step * STEP) }));

test('a round starts and ends facing the visitor, and rests for more than half of it', () => {
  assert.deepEqual(round[0].target, FACING_FRONT);
  assert.deepEqual(round.at(-1)?.target, FACING_FRONT);
  assert.ok(round.filter(({ target }) => target === FACING_FRONT).length > round.length / 2);
});

test('the head gets all the way down before the blink, and the eyes are open again before it leaves', () => {
  let motion = { lead: FACING_FRONT, look: FACING_FRONT };
  for (const { target, blink } of round) {
    motion = advance(motion, target, STEP, 170);
    if (blink > 0) assert.ok(poseGap(motion.look, GLANCE) < 0.5, JSON.stringify(motion.look));
  }
  assert.ok(round.some(({ blink }) => blink === 1));
  assert.ok(poseGap(motion.look, FACING_FRONT) < 0.02, 'back at the front');
});

test('it starts from the other side each time', () => {
  const aside = (time: number) => Math.max(...round.map((act) => Math.abs(actAt(act.time + time).target.yaw))) * Math.sign(actAt(time + 1000).target.yaw);
  assert.equal(aside(0), -aside(ROUND_MS));
});

test('nothing happens before the start, and a stopped act rests at the front', () => {
  assert.deepEqual(actAt(-1), { target: FACING_FRONT, blink: 0 });
  [0, 2000, ROUND_MS + 3350].forEach((time) => assert.deepEqual(actAt(atRest(time)), { target: FACING_FRONT, blink: 0 }));
});

test('a blink closes faster than it opens', () => {
  assert.equal(blinkAt(0), 0);
  assert.equal(blinkAt(90), 1);
  assert.ok(blinkAt(35) === 0.5 && blinkAt(175) === 0.5);
  assert.equal(blinkAt(400), 0);
});

test('each step of the way down shows on its own, and only the last one can close its eyes', () => {
  const weights = (pitch: number, blink = 0) => new Map(glanceShares({ yaw: 0, pitch }, blink).map(({ view, weight }) => [view, weight]));
  assert.deepEqual([...weights(0, 1)], [[FRONT, 1]]);
  GLANCE_VIEWS.forEach(({ view, pose }) => assert.deepEqual([...weights(pose.pitch)], [[view, 1]]));
  assert.equal(GLANCE_VIEWS.at(-1)?.view, GLANCE_VIEW);
  assert.deepEqual([...weights(GLANCE.pitch, 1)], [[SHUT_VIEW, 1]]);
  for (let pitch = 0; pitch <= GLANCE.pitch; pitch += 0.5) {
    const sum = [...weights(pitch, 0.4).values()].reduce((total, weight) => total + weight, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9);
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACING_FRONT, FRONT, VIEWS, advance, loadOrder, poseGap, poseTowards, reachable, sharesFor } from './pose.ts';

const all = () => true;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

test('the head looks straight ahead at a cursor on the face, and towards one beside or below it', () => {
  assert.deepEqual(poseTowards(0, 0, 500), { yaw: 0, pitch: 0 });
  assert.ok(poseTowards(300, 0, 500).yaw > 8, 'to the right');
  assert.ok(poseTowards(-300, 0, 500).yaw < -8, 'to the left');
  assert.ok(poseTowards(0, 300, 500).pitch > 4, 'down');
  assert.ok(poseTowards(0, -300, 500).pitch < -4, 'up');
});

test('the head never turns past what was rendered, and always turns further for a further cursor', () => {
  const far = poseTowards(1e6, -1e6, 500);
  assert.ok(far.yaw <= 28 && far.pitch >= -14);
  const yaws = [100, 300, 600, 1200].map((across) => poseTowards(across, 0, 500).yaw);
  assert.deepEqual([...yaws].sort((one, other) => one - other), yaws);
});

test('the shares always add up to one', () => {
  for (let yaw = -28; yaw <= 28; yaw += 3.5) {
    for (let pitch = -14; pitch <= 14; pitch += 3.5) {
      assert.ok(Math.abs(sum(sharesFor({ yaw, pitch }, all).map(({ weight }) => weight)) - 1) < 1e-9);
    }
  }
});

test('a rendered pose shows on its own', () => {
  VIEWS.forEach((view, index) => {
    const shares = sharesFor(view, all);
    assert.deepEqual(shares, [{ view: index, weight: 1 }]);
  });
});

test('half way between two poses both show equally', () => {
  const shares = sharesFor({ yaw: 7, pitch: 0 }, all);
  assert.equal(shares.length, 2);
  shares.forEach(({ weight }) => assert.ok(Math.abs(weight - 0.5) < 1e-9));
});

test('with only the front loaded, every direction uses it', () => {
  assert.deepEqual(sharesFor({ yaw: 21, pitch: -9 }, (view) => view === FRONT), [{ view: FRONT, weight: 1 }]);
});

test('once everything has loaded the head can hold any pose', () => {
  for (let yaw = -28; yaw <= 28; yaw += 2) for (let pitch = -14; pitch <= 14; pitch += 2) assert.deepEqual(reachable({ yaw, pitch }, all), { yaw, pitch });
});

test('while loading, the head holds back instead of stretching a view', () => {
  const held = reachable({ yaw: 28, pitch: 14 }, (view) => view === FRONT);
  assert.ok(held.yaw > 4 && Math.hypot(held.yaw, held.pitch) <= 12, JSON.stringify(held));
});

test('the head starts gently, never overshoots and arrives', () => {
  const target = { yaw: 20, pitch: -8 };
  let motion = { lead: FACING_FRONT, look: FACING_FRONT };
  const yaws = Array.from({ length: 90 }, () => {
    motion = advance(motion, target, 16.7, 100);
    return motion.look.yaw;
  });
  const steps = yaws.map((yaw, index) => yaw - (yaws[index - 1] ?? 0));
  assert.ok(steps[0] < Math.max(...steps) / 2, 'the first step is a small one');
  assert.ok(steps.every((step) => step >= 0) && yaws[89] <= 20);
  assert.ok(poseGap(motion.look, target) < 0.02);
});

test('the front loads first and every view loads once', () => {
  const order = loadOrder();
  assert.equal(order[0], FRONT);
  assert.equal(new Set(order).size, VIEWS.length);
});

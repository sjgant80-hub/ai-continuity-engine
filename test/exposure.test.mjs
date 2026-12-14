import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exposure, LIMITS } from '../src/exposure.mjs';

const ok = { perDay: 200, days: 3, cost: 40 };

test('it multiplies your volume, your days and the measured share, and your cost per task', () => {
  assert.deepEqual(exposure(ok, { worse: 8, of: 24 }), { share: 8 / 24, tasks: 200, cost: 8000 });
  assert.deepEqual(exposure({ perDay: 1000, days: 2, cost: 5 }, { worse: 24, of: 24 }), { share: 1, tasks: 2000, cost: 10000 });
  assert.deepEqual(exposure(ok, { worse: 0, of: 24 }), { share: 0, tasks: 0, cost: 0 });
  assert.deepEqual(exposure({ perDay: 0, days: 3, cost: 40 }, { worse: 8, of: 24 }), { share: 8 / 24, tasks: 0, cost: 0 });
  assert.deepEqual(exposure({ perDay: 200, days: 0, cost: 40 }, { worse: 8, of: 24 }), { share: 8 / 24, tasks: 0, cost: 0 });
  assert.deepEqual(exposure({ perDay: 200, days: 3, cost: 0 }, { worse: 8, of: 24 }), { share: 8 / 24, tasks: 200, cost: 0 });
});

test('tasks and cost are whole numbers, rounded from the exact product, not from the rounded tasks', () => {
  assert.deepEqual(exposure({ perDay: 10, days: 1, cost: 3 }, { worse: 1, of: 3 }), { share: 1 / 3, tasks: 3, cost: 10 });
  assert.deepEqual(exposure({ perDay: 10, days: 1, cost: 1 }, { worse: 2, of: 3 }), { share: 2 / 3, tasks: 7, cost: 7 });
});

test('it refuses what is not a plain number in range, with null and never a figure', () => {
  const m = { worse: 8, of: 24 };
  for (const bad of [-1, NaN, Infinity, '200', null, undefined, {}, [], true]) {
    assert.equal(exposure({ ...ok, perDay: bad }, m), null);
    assert.equal(exposure({ ...ok, days: bad }, m), null);
    assert.equal(exposure({ ...ok, cost: bad }, m), null);
    assert.equal(exposure(ok, { worse: bad, of: 24 }), null);
    assert.equal(exposure(ok, { worse: 8, of: bad }), null);
  }
  assert.equal(exposure(null, m), null);
  assert.equal(exposure(ok, null), null);
  assert.equal(exposure(undefined, undefined), null);
  assert.equal(exposure({}, {}), null);
});

test('each figure is accepted exactly at its top and refused above it', () => {
  const m = { worse: 1, of: 2 };
  assert.notEqual(exposure({ ...ok, perDay: LIMITS.perDay }, m), null);
  assert.equal(exposure({ ...ok, perDay: LIMITS.perDay + 1 }, m), null);
  assert.notEqual(exposure({ ...ok, days: LIMITS.days }, m), null);
  assert.equal(exposure({ ...ok, days: LIMITS.days + 1 }, m), null);
  assert.notEqual(exposure({ ...ok, cost: LIMITS.cost }, m), null);
  assert.equal(exposure({ ...ok, cost: LIMITS.cost + 1 }, m), null);
  assert.notEqual(exposure(ok, { worse: 1, of: 1000000 }), null);
  assert.equal(exposure(ok, { worse: 1, of: 1000001 }), null);
});

test('the share is a share: worse cannot exceed the number of tasks, and the suite cannot be empty', () => {
  assert.notEqual(exposure(ok, { worse: 24, of: 24 }), null);
  assert.equal(exposure(ok, { worse: 25, of: 24 }), null);
  assert.equal(exposure(ok, { worse: 0, of: 0 }), null);
  assert.equal(exposure(ok, { worse: 0, of: 0.5 }), null);
  assert.notEqual(exposure(ok, { worse: 0, of: 1 }), null);
  assert.deepEqual(LIMITS, { perDay: 10000000, days: 3650, cost: 1000000000 });
  assert.equal(Object.isFrozen(LIMITS), true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { day, daysLeft, schedule, finalReview } from '../../src/js/spacing.js';

test('cap reviews at one fifth of remaining days, with a one-day floor', () => {
  const now = new Date(2027, 0, 14, 22).getTime();
  assert.equal(daysLeft('2027-01-15', now), 1);
  for (const [days, wait] of [[27, 5], [7, 1], [1, 1], [-1, 30]]) {
    assert.deepEqual(schedule(4, true, days, now), { box: 5, due: day(now) + wait });
    assert.deepEqual(schedule(4, false, days, now), { box: 0, due: day(now) + 1 });
  }
});

test('only confident misses from the available bank enter the final review', () => {
  const history = { a: { confidentMiss: true }, held: { confidentMiss: true } };
  const bank = [{ id: 'a' }, { id: 'b' }];
  for (const days of [3, 0, -1]) assert.deepEqual(finalReview(bank, history, days), []);
  assert.deepEqual(finalReview(bank, history, 2), [bank[0]]);
});

import { reviewState } from '../../src/js/spacing.js';
test('confidence changes scheduling without changing marks', () => {
  for (const [correct, confidence, box, confidentMiss] of [
    [true, 'Guess', 0, false], [true, 'Sure', 5, false],
    [false, 'Sure', 0, true], [false, 'Unsure', 0, false],
  ]) {
    const state = reviewState(4, correct, confidence, 27, 0);
    assert.deepEqual(state, { box, confidentMiss, due: box ? 5 : 1 });
  }
});

import { dueDay } from '../../src/js/spacing.js';
test('without an exam date reviews keep the normal interval and skip exam prompts', () => {
  const now = new Date(2027, 0, 15, 12).getTime();
  const remaining = daysLeft(undefined, now);
  assert.equal(remaining, null);
  assert.equal(schedule(4, true, remaining, now).due, day(now) + 30);
  assert.equal(dueDay({ last: now, box: 5 }), day(now) + 30);
  assert.deepEqual(finalReview([{ id: 'a' }], { a: { confidentMiss: true } }, remaining), []);
});

test('legacy review intervals shorten without postponing earlier reviews', () => {
  const last = new Date(2027, 0, 10, 23).getTime();
  const date = '2027-01-15';
  assert.equal(dueDay({ last, box: 5, due: day(last) + 30 }, date), day(last) + 1);
  assert.equal(dueDay({ at: last, last: 1 }, date), day(last) + 1);
  assert.equal(dueDay({ last, box: 5, due: day(last) }, date), day(last));
  assert.equal(day(new Date(2027, 0, 11).getTime()), day(last) + 1);
});

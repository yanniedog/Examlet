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

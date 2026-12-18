import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreKfp, pickKfp } from '../../src/js/kfp.js';
import { readJSON } from '../helpers.mjs';

const bank = readJSON('content/kfp/items.json');
const item = { select_count: 3, answer: ['B', 'D', 'F'] };

test('KFP score: a mark per correct pick, zero if more picked than asked', () => {
  assert.equal(scoreKfp(item, ['B', 'D', 'F']), 1);
  assert.equal(scoreKfp(item, ['B', 'D']), 2 / 3);
  assert.equal(scoreKfp(item, ['B', 'A', 'C']), 1 / 3);
  assert.equal(scoreKfp(item, []), 0);
  assert.equal(scoreKfp(item, undefined), 0);
  assert.equal(scoreKfp(item, ['B', 'D', 'F', 'A']), 0);
  assert.equal(scoreKfp(item, ['B', 'B', 'D']), 2 / 3, 'duplicate picks count once');
});

test('every reviewed KFP case scores 1 for its own answer', () => {
  for (const it of bank.items) assert.equal(scoreKfp(it, it.answer), 1, it.id);
});

test('KFP picker: untried cases first, then the lowest scores, never duplicates', () => {
  const items = bank.items;
  const history = Object.fromEntries(items.slice(0, items.length - 3).map((it, i) => [it.id, { last: i === 0 ? 0 : 1 }]));
  const set = pickKfp(items, 4, history);
  assert.equal(set.length, 4);
  assert.equal(new Set(set.map((i) => i.id)).size, 4);
  const fresh = items.slice(-3).map((i) => i.id);
  assert.deepEqual(set.slice(0, 3).map((i) => i.id).sort(), fresh.sort());
  assert.equal(set[3].id, items[0].id);
  assert.equal(pickKfp(items, 100, {}).length, items.length);
});

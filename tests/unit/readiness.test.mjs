import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readinessScore, readinessBand } from '../../src/js/core.js';
import { evidence } from '../../src/js/readiness.js';

test('readiness evidence counts distinct attempts without changing r1 history or scores', () => {
  const items = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, unit_id: id, unit: id }));
  const h = { a: { seen: 10, right: 5 }, b: { seen: 5, right: 5 }, retired: { seen: 8, right: 8 } };
  const previous = globalThis.localStorage;
  try {
    globalThis.localStorage = { getItem: () => JSON.stringify(h) };
    assert.equal(readinessScore({ items }), 51);
    const data = evidence(items, h);
    assert.deepEqual([data.first, data.attempts, data.covered, data.total], [2, 15, 2, 5]);
    assert.deepEqual(data.gaps.map(g => g.id), ['a', 'c', 'd']);
    assert.equal(readinessBand(readinessScore({ items })), '50-59');
    h.a.seen = 9;
    assert.equal(readinessScore({ items }), null);
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});

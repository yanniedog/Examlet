import assert from 'node:assert/strict';
import test from 'node:test';

import akt from '../content/akt/items.json' with { type: 'json' };
import kfp from '../content/kfp/items.json' with { type: 'json' };
import stamps from '../content/stamps/scenarios.json' with { type: 'json' };
import { validate } from '../src/worker/events.js';

// Run explicitly on a release candidate: node --test tests/report-id-coverage.mjs
// Exercise the real Worker validator with source-bank IDs without submitting
// reports or touching live storage.
test('the Worker accepts reports for every published exam item ID', () => {
  const banks = [
    ['AKT', akt.items],
    ['KFP', kfp.items],
    ['StAMPS', stamps.scenarios],
  ];
  const rejected = [];
  for (const [bank, entries] of banks) {
    assert.ok(entries.length > 0, `${bank} source bank is empty`);
    for (const { id } of entries) {
      assert.ok(typeof id === 'string' && id.length > 0, `${bank} item has no ID`);
      const result = validate({ kind: 'report', item: id, problem: 'typo', note: '' });
      if (result.report?.item !== id || result.error) {
        rejected.push(`${bank} ${id}: ${result.error ?? 'no matching report'}`);
      }
    }
  }
  assert.equal(rejected.length, 0, rejected.join('\n'));
});

test('AKT round reporting does not extend beyond the six shipped rounds', () => {
  const liveRoundIds = akt.items.map(({ id }) => id).filter(id => /^akt-r[1-6]-\d{2}$/.test(id));
  assert.ok(liveRoundIds.length > 0, 'No published AKT round IDs');
  for (const id of liveRoundIds) {
    for (const outside of [0, 7]) {
      const candidate = id.replace(/^akt-r[1-6]-/, `akt-r${outside}-`);
      const result = validate({ kind: 'report', item: candidate, problem: 'typo', note: '' });
      assert.ok(result.error && !result.report, `Unpublished round accepted for ${id}`);
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { read, readJSON } from '../helpers.mjs';
import { bankDelta, bankPolicyErrors } from '../../scripts/governance/banks.mjs';

const policy = readJSON('docs/governance/proposed-policy.json');

test('the proposed bank limits are explicit and the ordinary test thresholds are not a bank policy', () => {
  assert.deepEqual(bankPolicyErrors(policy), []);
  assert.ok(bankPolicyErrors(readJSON('tests/standards.json')).some(s => s.includes('content_max_changed_per_pr')));
});

for (const [path, { list, floor }] of Object.entries(policy.content_banks)) {
  test(`${path} retains all real IDs and ignores JSON key order`, () => {
    const source = read(path);
    const data = JSON.parse(source);
    const ids = data[list].map(item => item.id);
    assert.ok(ids.length >= floor);
    const reordered = JSON.stringify(data, (_, value) => value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).reverse()) : value);
    assert.notEqual(reordered, JSON.stringify(data));
    const same = bankDelta(source, reordered, list);
    assert.deepEqual(same.changed, []);
    assert.deepEqual(same.removed, []);
    assert.equal(same.size, ids.length);
    assert.equal(same.replaced, 0);
    assert.deepEqual(bankDelta(undefined, source, list).changed, ids);
    assert.deepEqual(bankDelta(source, undefined, list).removed, ids);
  });
}

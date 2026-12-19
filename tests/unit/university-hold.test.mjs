import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { assertUniversityHold } from '../../scripts/content-check.mjs';

const root = new URL('../../', import.meta.url);
const entries = path => readdirSync(new URL(path, root));
const json = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));

test('RB-0.2 keeps the proposed university input path outside the source bank', () => {
  const content = entries('content/');
  assert.ok(content.length > 0);
  assertUniversityHold(content);
  assert.ok(!content.some(entry => entry.toLowerCase() === 'uni'));
});

test('published data contains only approved files and the exact existing exam banks', () => {
  const banks = {
    'akt-items.json': 'content/akt/items.json',
    'kfp-items.json': 'content/kfp/items.json',
    'stamps.json': 'content/stamps/scenarios.json',
  };
  const allowed = [...Object.keys(banks), 'akt-units.json', 'guards.json', 'lab-values.json', 'site.json'];
  assert.deepEqual(entries('dist/data/').sort(), allowed.sort());
  for (const [file, path] of Object.entries(banks)) {
    assert.deepEqual(json('dist/data/' + file), json(path));
  }
});

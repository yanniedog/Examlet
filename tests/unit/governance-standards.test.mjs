import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readJSON } from '../helpers.mjs';
import {
  baselineKeys, changedSettings, declaredVersion, increased, logEntry,
} from '../../scripts/governance/standards.mjs';

const read = file => readFileSync(join(ROOT, file), 'utf8');
const rules = read('docs/RULEBOOK.md');

test('initial standards adoption includes numeric limits and non-numeric settings', () => {
  const actual = read('tests/standards.json');
  const keys = changedSettings(null, actual);
  assert.ok(keys.includes('content.long_key_cue_margin'));
  assert.ok(keys.includes('css.id_selectors'));
  assert.ok(keys.includes('copy_rules./checkin'));
  assert.ok(!keys.includes('$comment'));
  assert.deepEqual(changedSettings(actual, actual), []);
  assert.deepEqual(changedSettings(actual, null), keys);
});

test('policy prose requiring a baseline is not itself measured evidence', () => {
  assert.match(rules, /measured baseline/);
  assert.equal(baselineKeys(rules).size, 0);
  assert.equal(baselineKeys(read('docs/decisions/ADR-0013-offline-checker.md')).size, 0);
});

test('actual complete log entries match only their own roadmap item', () => {
  const { tools } = readJSON('docs/governance/proposed-policy.json');
  const entries = read('docs/PROGRESS_LOG.md').split(/\r?\n/);
  const entry = entries.find(line => line.includes('Recorded owner approval for ADR-0011'));
  assert.ok(logEntry(entry, 'P0.1', tools));
  assert.ok(!logEntry(entry, 'M', tools));
  const incomplete = entries.find(line => line.includes('Reconciled #46 against'));
  assert.ok(incomplete);
  assert.ok(!logEntry(incomplete, 'M', tools));
});

test('only an increase in the three-part version qualifies', () => {
  const current = declaredVersion(rules);
  const pkg = readJSON('package.json').version;
  assert.ok(current && pkg);
  assert.equal(increased(current, current), false);
  assert.equal(increased(current, declaredVersion(read('docs/PROGRESS_LOG.md'))), false);
  // Order the real version strings numerically without assuming which project moves first.
  const [lower, higher] = [current, pkg].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  assert.equal(increased(higher, lower), false);
  assert.equal(increased(lower, higher), lower !== higher);
});

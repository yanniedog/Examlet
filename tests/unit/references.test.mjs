import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceProblems } from '../../scripts/reference-check.mjs';

test('references require complete provenance and a deep HTTPS link', () => {
  const valid = { title: 'Topic', publisher: 'Office', version: '1', accessed: '2026-12-19', url: 'https://example.org/topic' };
  const check = patch => referenceProblems([{ id: 'case', sources: [valid, { ...valid, ...patch }] }]);
  assert.deepEqual(check({}), []);
  for (const url of ['', 'bad', 'http://example.org/a', 'https://u@example.org/a', 'https://example.org/?a=b',
    'https://example.org/path/..', 'https://example.org//']) assert.match(check({ url })[0], /case source 2: expected/);
  for (const accessed of ['', '2026-02-29', '2026-13-01']) assert.match(check({ accessed })[0], /access date/);
  for (const key of ['publisher', 'title', 'version']) assert.ok(check({ [key]: ' ' }).length);
  assert.ok(referenceProblems([{ id: 'case', sources: [] }]).length);
});

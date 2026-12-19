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

import { correctionProblems, editorialDate } from '../../scripts/reference-check.mjs';

test('reference fields reject coerced arrays, future dates and network-local hosts', () => {
  const today = '2026-12-19';
  const valid = { url: 'https://example.org/a', accessed: today, title: 'T', publisher: 'P', version: '1' };
  const check = patch => referenceProblems([{ id: 'i', sources: [{ ...valid, ...patch }] }], today);
  for (const host of ['localhost', 'sub.localhost.', '10.0.0.1', '172.16.1.2', '192.168.1.1', '127.1', '[::1]', '[fe80::1]']) {
    assert.ok(check({ url: 'https://' + host + '/topic' }).length);
  }
  for (const patch of [{ url: [valid.url] }, { accessed: [today] }, { accessed: '2026-12-20' }]) assert.ok(check(patch).length);
  assert.equal(editorialDate(new Date('2026-12-18T13:00:00Z')), today);
});

test('corrections require a known ID, real date and explanation', () => {
  const check = patch => correctionProblems([{ item_id: 's', date: '2024-02-29', change: 'Fixed', ...patch }], new Set(['s']), '2026-12-19');
  assert.deepEqual(check({}), []);
  for (const patch of [{ item_id: 'x' }, { date: '2025-02-29' }, { date: 'bad' }, { change: ' ' }, { change: [] }]) assert.ok(check(patch).length);
});

import { sittingProblems } from '../../scripts/reference-check.mjs';
import { referenceURL } from '../../src/js/reference.js';

test('reserved DNS names and malformed sitting dates are rejected', () => {
  for (const name of ['router.home', 'home.arpa', 'x.home.arpa', 'office.test', 'x.invalid']) {
    assert.equal(referenceURL('https://' + name + '/topic'), null);
  }
  const check = date => sittingProblems({ exams: [{ sittings: [{ date }] }], kfp_sitting: { date: '2027-01-16' } });
  assert.equal(check('2027-02-30').length, 1);
  assert.deepEqual(check('2028-02-29'), []);
});

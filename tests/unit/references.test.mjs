import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceProblems } from '../../scripts/reference-check.mjs';

test('references require complete provenance and a deep HTTPS link', () => {
  const valid = { title: 'Topic', publisher: 'Office', version: '1', accessed: '2026-12-19', url: 'https://www.racgp.org.au/topic' };
  const check = patch => referenceProblems([{ id: 'case', sources: [valid, { ...valid, ...patch }] }], '2026-12-19');
  assert.deepEqual(check({}), []);
  for (const url of ['', 'bad', 'http://racgp.org.au/a', 'https://u@racgp.org.au/a', 'https://racgp.org.au/?a=b',
    'https://racgp.org.au/path/..', 'https://racgp.org.au//']) assert.match(check({ url })[0], /case source 2: expected/);
  for (const accessed of ['', '2026-02-29', '2026-13-01']) assert.match(check({ accessed })[0], /access date/);
  for (const key of ['publisher', 'title', 'version']) assert.ok(check({ [key]: ' ' }).length);
  assert.ok(referenceProblems([{ id: 'case', sources: [] }]).length);
});

import { correctionProblems, editorialDate } from '../../scripts/reference-check.mjs';

test('reference fields reject coerced arrays, future dates and network-local hosts', () => {
  const today = '2026-12-19';
  const valid = { url: 'https://racgp.org.au/a', accessed: today, title: 'T', publisher: 'P', version: '1' };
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

import { publicCalendar, sittingProblems } from '../../scripts/reference-check.mjs';
import { currentSitting, nextSitting, nextCalendarDelay } from '../../src/js/calendar.js';
import { referenceURL } from '../../src/js/reference.js';

const row = { date: '2027-01-15', verified: '2026-12-19', stale_after: '2027-01-15' };
const site = {
  exams: [{ sittings: [row] }],
  kfp_sitting: { ...row, date: '2027-01-16', stale_after: '2027-01-16' },
  shadow: { opens: '2027-01-03T02:00:00Z', closes: '2027-01-10T13:00:00Z' },
};

test('reserved DNS names and malformed sitting dates are rejected', () => {
  for (const name of ['router.home', 'home.arpa', 'x.home.arpa', 'office.test', 'x.invalid']) {
    assert.equal(referenceURL('https://' + name + '/topic'), null);
  }
  for (const host of ['node.alt', 'example.com', 'example.org', 'example.net']) {
    assert.equal(referenceURL('https://' + host + '/topic'), null);
    assert.equal(referenceURL('https://sub.' + host + './topic'), null);
  }
  assert.ok(referenceURL('https://notexample.org/topic'));
  const check = date => sittingProblems({ ...site, exams: [{ sittings: [{ ...row, date }] }] }, row.verified);
  assert.equal(check('2027-02-30').length, 1);
  assert.deepEqual(check('2028-02-29'), []);
});

test('both calendar types need real verification and expiry dates in order', () => {
  for (const patch of [{ verified: undefined }, { stale_after: undefined }, { verified: '2026-12-20' },
    { verified: '2026-02-29' }, { stale_after: '2027-02-30' }, { stale_after: '2026-12-18' }]) {
    const bad = { ...row, ...patch };
    assert.equal(sittingProblems({ ...site, kfp_sitting: bad }, row.verified).length, 1);
    assert.equal(sittingProblems({ ...site, exams: [{ sittings: [bad] }] }, row.verified).length, 1);
  }
});

test('Shadow window needs ordered, real UTC instants', () => {
  const check = patch => sittingProblems({ ...site, shadow: { ...site.shadow, ...patch } }, row.verified);
  for (const value of ['2027-02-30T00:00:00Z', '2027-01-05T24:00:00Z', '2027-01-05', null, [site.shadow.opens]]) {
    assert.equal(check({ opens: value }).length, 1);
    assert.equal(check({ closes: value }).length, 1);
  }
  assert.equal(check({ closes: site.shadow.opens }).length, 1);
  assert.equal(check({ opens: '2027-01-11T01:00:00Z' }).length, 1);
});

test('calendar expires after the Hobart boundary without breaking later builds', () => {
  const after = '2027-01-17';
  assert.deepEqual(sittingProblems(site, after), []);
  assert.deepEqual(publicCalendar(site, row.date).exams, site.exams);
  assert.deepEqual(publicCalendar(site, '2027-01-16'), { exams: [{ sittings: [] }], kfp_sitting: site.kfp_sitting });
  assert.deepEqual(publicCalendar(site, after), { exams: [{ sittings: [] }] });
  const early = { ...site.kfp_sitting, stale_after: '2027-01-10' };
  assert.equal('kfp_sitting' in publicCalendar({ ...site, kfp_sitting: early }, row.date), false);
});

test('cached rows expire separately at Hobart midnight even when the exam is still ahead', () => {
  const early = { ...site.kfp_sitting, stale_after: '2027-01-10' };
  const cached = publicCalendar({ ...site, kfp_sitting: early }, '2027-01-09');
  const now = Date.parse('2027-01-10T12:59:59.999Z');
  assert.equal(nextCalendarDelay(now), 1);
  assert.equal(currentSitting(cached.kfp_sitting, editorialDate(now)), early);
  assert.equal(currentSitting(cached.kfp_sitting, editorialDate(now + 1)), undefined);
  assert.equal(nextSitting(cached.exams[0], editorialDate(now + 1)), row);
  assert.equal(nextSitting({ sittings: [early, row] }, editorialDate(now + 1)), row);
  assert.equal(currentSitting({ ...early, stale_after: '2027-02-01' }, '2027-01-17'), undefined);
});

test('missing calendars give empty lists and no runtime sitting', () => {
  assert.deepEqual(publicCalendar({ exams: [{}] }, row.date), { exams: [{ sittings: [] }] });
  assert.equal(nextSitting({}), undefined);
  assert.equal(currentSitting(undefined), undefined);
});

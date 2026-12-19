import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../src/worker/index.js';
import { validate, suppress } from '../../src/worker/events.js';
import { BUDGET } from '../../src/worker/budget.js';
import { createD1 } from '../../scripts/d1-shim.mjs';
import { ROOT, readJSON } from '../helpers.mjs';

const ORIGIN = 'https://examlet.com';
const ctx = { waitUntil() {} };
const setup = (extra = {}) => ({ DB: createD1(ROOT), WRITES: 'on', ...extra });
const post = (env, body, headers = {}) => worker.fetch(new Request(`${ORIGIN}/api/e`, {
  method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
}), env, ctx);
const json = async (res) => ({ status: res.status, body: await res.json() });
const founding = (email) => ({ kind: 'founding', email, adult: true, exam: 'racgp-akt', terms: 'alpha-2026-12-18', updates: true });

test('founding sign-up stores one row and counts once, duplicates are not double counted', async () => {
  const env = setup();
  assert.equal((await post(env, founding('a@example.com'))).status, 200);
  assert.equal((await post(env, founding('A@example.com'))).status, 200);
  const stats = await json(await worker.fetch(new Request(`${ORIGIN}/api/stats`), env, ctx));
  assert.deepEqual(stats.body.rows.find((r) => r.metric === 'founding'), { metric: 'founding', k1: 'count', k2: '', n: 1 });
});

test('member and report tables refuse inserts past their caps', async () => {
  const env = setup();
  env.DB.raw.prepare("INSERT INTO counters VALUES ('founding','count','',?)").run(BUDGET.TABLE_MAX_ROWS.members);
  env.DB.raw.prepare("INSERT INTO counters VALUES ('rows','reports','',?)").run(BUDGET.TABLE_MAX_ROWS.reports);
  assert.equal((await post(env, founding('b@example.com'))).status, 503);
  assert.equal((await post(env, { kind: 'report', item: 'akt-0001', problem: 'typo', note: '' })).status, 503);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) c FROM members').get().c, 0);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) c FROM reports').get().c, 0);
});

test('daily write budget stops writes', async () => {
  const env = setup();
  env.DB.raw.prepare('INSERT INTO budget VALUES (1, ?, ?)').run(new Date().toISOString().slice(0, 10), BUDGET.DAILY_WRITE_EVENTS);
  for (let i = 0; i < 3; i += 1) {
    const r = await json(await post(env, { kind: 'intent', intent: 'preorder-akt' }));
    assert.equal(r.status, 503);
    assert.equal(r.body.error.code, 'budget');
  }
  assert.equal(env.DB.raw.prepare('SELECT n FROM budget').get().n, BUDGET.DAILY_WRITE_EVENTS, 'rejected requests must not write');
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) c FROM counters WHERE metric = 'intent'").get().c, 0);
});

test('caps hold under concurrent requests, and row counters match the rows', async () => {
  const env = setup();
  env.DB.raw.prepare("INSERT INTO counters VALUES ('rows','reports','',?)").run(BUDGET.TABLE_MAX_ROWS.reports - 1);
  const results = await Promise.all([1, 2, 3].map(() => post(env, { kind: 'report', item: 'akt-0002', problem: 'typo', note: '' })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 503, 503]);
  assert.equal(env.DB.raw.prepare("SELECT n FROM counters WHERE metric = 'rows' AND k1 = 'reports'").get().n, BUDGET.TABLE_MAX_ROWS.reports);
  await Promise.all(['d@example.com', 'd@example.com', 'e@example.com'].map((e) => post(env, founding(e))));
  assert.equal(env.DB.raw.prepare("SELECT n FROM counters WHERE metric = 'founding'").get().n, env.DB.raw.prepare('SELECT COUNT(*) c FROM members').get().c);
});

test('budget row resets on a new day and stays one row', async () => {
  const env = setup();
  env.DB.raw.prepare("INSERT INTO budget VALUES (1, '2000-01-01', 999999)").run();
  assert.equal((await post(env, { kind: 'pmf', answer: 'very' })).status, 200);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT n, COUNT(*) c FROM budget').get() }, { n: 1, c: 1 });
});

test('kill switch, rate limit, origin, size and type checks', async () => {
  assert.equal((await post(setup({ WRITES: 'off' }), { kind: 'pmf', answer: 'very' })).status, 503);
  assert.equal((await post(setup({ WRITE_LIMIT: { limit: async () => ({ success: false }) } }), { kind: 'pmf', answer: 'very' })).status, 429);
  assert.equal((await post(setup(), { kind: 'pmf', answer: 'very' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(setup(), 'x'.repeat(BUDGET.MAX_BODY_BYTES + 1))).status, 413);
  assert.equal((await post(setup(), { kind: 'pmf', answer: 'very' }, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await post(setup(), '{bad')).status, 400);
});

test('every write touches at most MAX_ROWS_PER_EVENT + 1 rows', async () => {
  const env = setup();
  const before = env.DB.usage.rowsWritten;
  const units = (await import('../../content/akt/units.json', { with: { type: 'json' } })).default.units;
  const ratings = Object.fromEntries(units.map((u) => [u.id, 3]));
  const v = validate({ kind: 'self-rating', sitting: '2027.1', ratings }, new Date('2027-01-13T00:00:00Z'));
  assert.ok(v.counters.length <= BUDGET.MAX_ROWS_PER_EVENT);
  await post(env, founding('c@example.com'));
  assert.ok(env.DB.usage.rowsWritten - before <= BUDGET.MAX_ROWS_PER_EVENT + 1);
});

test('errors never leak internals', async () => {
  const env = setup({ DB: { prepare() { throw new Error('D1_ERROR: SQLITE_BUSY SELECT x'); } } });
  const r = await post(env, { kind: 'pmf', answer: 'very' });
  const text = await r.text();
  assert.equal(r.status, 500);
  assert.doesNotMatch(text, /SQLITE|D1_|SELECT|at \w+ \(/);
});

test('validation: windows, allowlists and the note screen', () => {
  const sr = { kind: 'self-rating', sitting: '2027.1', ratings: { [Object.keys({})[0] || 'x']: 3 } };
  assert.ok(validate(sr, new Date('2027-01-13')).error, 'unknown unit rejected');
  assert.ok(validate({ kind: 'study', sitting: '2027.1', answers: { weeks: '5-8' } }, new Date('2027-01-10')).error, 'survey closed before the exam');
  const units = (u) => ({ kind: 'self-rating', sitting: '2027.1', ratings: { [u]: 3 } });
  const unit = readJSON('content/akt/units.json').units[0].id;
  assert.ok(!validate(units(unit), new Date('2027-01-14T12:00:00Z')).error, 'open late on 14 Jan in Sydney');
  assert.ok(validate(units(unit), new Date('2027-01-14T13:00:00Z')).error, 'closed from midnight 15 Jan in Sydney (exam day)');
  assert.ok(validate(units(unit), new Date('2027-01-15T12:00:00Z')).error, 'never open after the exam');
  assert.ok(!validate({ kind: 'study', sitting: '2027.1', answers: { weeks: '5-8' } }, new Date('2027-01-17')).error);
  assert.ok(validate({ kind: 'study', sitting: '2027.1', answers: { weeks: 'free text' } }, new Date('2027-01-17')).error, 'no free text after the exam');
  assert.ok(validate({ kind: 'outcome', sitting: '2027.1', result: 'pass', band: 'P2', readiness_band: '60-69' }, new Date('2027-01-20')).error, 'outcome closed until results');
  assert.ok(!validate({ kind: 'outcome', sitting: '2027.1', result: 'pass', band: 'P2', readiness_band: '60-69' }, new Date('2027-03-02')).error);
  assert.ok(validate({ kind: 'shadow', sitting: 'akt-2027.1', pct: 70 }, new Date('2026-12-20')).error, 'shadow closed');
  assert.deepEqual(validate({ kind: 'shadow', sitting: 'akt-2027.1', pct: 71 }, new Date('2027-01-05')).counters, [['shadow:akt-2027.1', '', '070']]);
  assert.ok(validate({ kind: 'report', item: 'akt-0001', problem: 'typo', note: 'email me x@y.com' }).error);
  assert.ok(validate({ kind: 'report', item: '../etc', problem: 'typo', note: '' }).error);
  assert.ok(!validate({ kind: 'report', item: 'kfp-hae-001', problem: 'typo', note: '' }).error);
  assert.ok(validate({ kind: 'founding', email: 'a@b.co', adult: false, exam: 'racgp-akt', terms: 't' }).error);
  assert.ok(validate({ kind: 'nope' }).error);
});

test('k-anonymity suppression hides small groups', () => {
  const rows = suppress([
    { metric: 'outcome:2027.1', k1: '60-69', k2: 'pass', n: 6 }, { metric: 'outcome:2027.1', k1: '60-69', k2: 'fail', n: 2 },
    { metric: 'outcome:2027.1', k1: '70-79', k2: 'pass', n: 12 }, { metric: 'founding', k1: 'count', k2: '', n: 1 },
  ]);
  assert.deepEqual(rows.map((r) => r.k1), ['70-79', 'count']);
});

test('Shadow distribution requires both a closed sitting and enough submissions across buckets', () => {
  const shadow = readJSON('content/site.json').shadow;
  const metric = `shadow:${shadow.id}`;
  const close = Date.parse(shadow.closes);
  const first = { metric, k1: '', k2: '060', n: shadow.min_n_for_percentile - 1 };
  const last = { metric, k1: '', k2: '080', n: 1 };
  const unrelated = [{ ...first, metric: 'shadow:other', n: 100 }, { ...first, k1: 'other', n: 100 }];
  const after = new Date(close + 1);
  for (const at of [close - 1, close, NaN]) {
    assert.deepEqual(suppress([first, last], new Date(at)), []);
  }
  assert.deepEqual(suppress([first, ...unrelated], after), []);
  assert.deepEqual(suppress([first, last, ...unrelated], after), [first, last]);
});

test('public stats withhold a single Shadow score without hiding founding totals', async () => {
  const env = setup();
  const shadow = readJSON('content/site.json').shadow;
  const insert = env.DB.raw.prepare('INSERT INTO counters VALUES (?, ?, ?, ?)');
  insert.run(`shadow:${shadow.id}`, '', '080', 1);
  insert.run('founding', 'count', '', 1);
  const stats = await json(await worker.fetch(new Request(`${ORIGIN}/api/stats`), env, ctx));
  assert.equal(stats.status, 200);
  assert.deepEqual(stats.body.rows, [{ metric: 'founding', k1: 'count', k2: '', n: 1 }]);
});

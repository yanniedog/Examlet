// Cost guard: blocks any change that could run up a Cloudflare bill. Jay was once billed
// $800 in a month by constant database audits on another project. This file is the fence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read, readJSON, standards } from '../helpers.mjs';
import { SQL } from '../../src/worker/sql.js';
import { BUDGET, CEILINGS } from '../../src/worker/budget.js';
import { maxCounterRows } from '../../src/worker/events.js';

const toml = read('wrangler.toml');
const tomlCode = toml.split('\n').map((l) => l.replace(/#.*$/, '')).join('\n');
const sections = [...tomlCode.matchAll(/^\s*\[\[?([\w.]+)\]\]?/gm)].map((m) => m[1]);
const migrations = readdirSync(join(ROOT, 'migrations')).filter((f) => f.endsWith('.sql')).sort().map((f) => read(`migrations/${f}`)).join('\n');
const workerSrc = readdirSync(join(ROOT, 'src/worker')).map((f) => [f, read(`src/worker/${f}`)]);

test('wrangler.toml uses only free or already-included features', () => {
  const allowed = new Set(['assets', 'd1_databases', 'ratelimits', 'observability', 'vars']);
  for (const s of sections) assert.ok(allowed.has(s), `wrangler.toml section [${s}] is not allowed by the cost guard`);
  const banned = /\b(triggers|crons|kv_namespaces|r2_buckets|queues|durable_objects|ai|vectorize|hyperdrive|browser|analytics_engine_datasets|workflows|services|tail_consumers|logpush|send_email|dispatch_namespaces|pipelines|containers|images|unsafe|limits|placement)\s*[=\]]/;
  assert.doesNotMatch(tomlCode, banned);
  assert.equal(sections.filter((s) => s === 'd1_databases').length, 1, 'exactly one D1 database');
  assert.match(tomlCode, /\[observability\]\s*\n\s*enabled\s*=\s*false/, 'Workers Logs must stay off');
  assert.match(tomlCode, /run_worker_first\s*=\s*\["\/api\/\*"\]/, 'only /api/* may run the Worker; pages must stay free static assets');
  assert.match(tomlCode, /workers_dev\s*=\s*false/);
  assert.match(tomlCode, /simple\s*=\s*\{\s*limit\s*=\s*(\d+)\s*,\s*period\s*=\s*60\s*\}/);
  const limit = Number(tomlCode.match(/limit\s*=\s*(\d+)/)[1]);
  assert.ok(limit <= BUDGET.WRITES_PER_IP_PER_MIN, 'per-IP rate limit must not exceed budget');
});

test('Worker has no scheduled, queue or background work', () => {
  for (const [f, src] of workerSrc) {
    assert.doesNotMatch(src, /\b(scheduled|queue|tail|alarm)\s*\(/, `${f}: no scheduled/queue/alarm handlers`);
    assert.doesNotMatch(src, /setInterval|setTimeout/, `${f}: no timers`);
    if (f === 'auth.js') {
      assert.match(src, /GOOGLE_TOKEN_URL\s*=\s*'https:\/\/oauth2\.googleapis\.com\/token'/, 'auth.js must pin Google token endpoint');
      assert.match(src, /GOOGLE_CERTS_URL\s*=\s*'https:\/\/www\.googleapis\.com\/oauth2\/v3\/certs'/, 'auth.js must pin Google certs endpoint');
      const fetchCalls = [...src.matchAll(/\bfetch\s*\(([^,)]+)/g)].map((m) => m[1].trim());
      assert.deepEqual(fetchCalls.sort(), ['GOOGLE_CERTS_URL', 'GOOGLE_TOKEN_URL'], 'auth.js may only fetch Google token and certs endpoints');
      for (const m of src.matchAll(/https?:\/\/[^\s'"`)]+/g)) {
        assert.ok(
          m[0].startsWith('https://accounts.google.com')
            || m[0].startsWith('https://oauth2.googleapis.com/token')
            || m[0].startsWith('https://www.googleapis.com/oauth2/v3/certs')
            || m[0].startsWith('https://examlet.com'),
          `auth.js: unexpected external URL ${m[0]}`,
        );
      }
    } else {
      assert.doesNotMatch(src, /fetch\(\s*['"`]https?:/, `${f}: no outbound calls`);
      assert.doesNotMatch(src, /(?<!async\s)\bfetch\s*\(/, `${f}: no outbound fetch calls`);
    }
  }
});

test('Worker only runs the statements in sql.js', () => {
  for (const [f, src] of workerSrc) {
    for (const m of src.matchAll(/\.prepare\(([^)]*)\)/g)) assert.match(m[1], /^SQL\.\w+$/, `${f}: prepare(${m[1]}) must use a SQL.* constant`);
    if (f !== 'sql.js') assert.doesNotMatch(src, /\b(SELECT|INSERT|UPDATE|DELETE)\s+(?:INTO\s+|FROM\s+|\w+\s+SET)/i, `${f}: SQL must live in sql.js`);
  }
});

test('no statement scans a table, deletes, or sorts', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(migrations);
  for (const [name, sql] of Object.entries(SQL)) {
    assert.doesNotMatch(sql, /\b(DELETE|DROP|ALTER|VACUUM|ORDER\s+BY|GROUP\s+BY|LIKE|COUNT\s*\(|JOIN)\b/i, `${name}: forbidden SQL keyword`);
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...Array(9).fill(null).slice(0, (sql.match(/\?\d/g) || []).reduce((m, p) => Math.max(m, Number(p.slice(1))), 0)));
    for (const row of plan) assert.doesNotMatch(row.detail, /^SCAN (?!CONSTANT ROW)/, `${name}: full table scan (${row.detail})`);
  }
});

test('schema: only budgeted tables, no extra indexes or triggers', () => {
  const tables = [...migrations.matchAll(/CREATE TABLE (\w+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(tables, ['counters', ...Object.keys(BUDGET.TABLE_MAX_ROWS)].sort(), 'every table needs a row cap in budget.js');
  assert.doesNotMatch(migrations, /CREATE\s+(UNIQUE\s+)?INDEX|CREATE\s+TRIGGER|CREATE\s+VIEW/i, 'indexes and triggers multiply write cost');
  for (const t of Object.keys(BUDGET.TABLE_MAX_ROWS).filter((t) => t !== 'budget')) {
    const insert = Object.values(SQL).find((s) => new RegExp(`INSERT INTO ${t}\\b`).test(s));
    assert.ok(insert && /WHERE COALESCE\(\(SELECT n FROM counters/.test(insert), `INSERT into ${t} must be cap-guarded in SQL`);
  }
});

test('counter keys are bounded by allowlists', () => {
  assert.ok(maxCounterRows() <= BUDGET.COUNTER_ROWS_MAX, `${maxCounterRows()} possible counter rows > ${BUDGET.COUNTER_ROWS_MAX}`);
});

test('worst-case monthly usage stays under the ceilings, and ceilings under 10% of included quota', () => {
  const inc = standards.cloudflare_included_monthly;
  const frac = standards.cost_ceiling_fraction_of_included;
  const written = BUDGET.DAILY_WRITE_EVENTS * (BUDGET.MAX_ROWS_PER_EVENT + 1) * 31;
  const statsReads = BUDGET.COUNTER_ROWS_MAX * (86400 / BUDGET.STATS_CACHE_SECONDS) * standards.assumed_edge_locations_for_stats_cache * 31;
  const writeReads = BUDGET.DAILY_WRITE_EVENTS * 4 * 31;
  assert.ok(written <= CEILINGS.monthly_rows_written, `rows written ${written} > ceiling`);
  assert.ok(statsReads + writeReads <= CEILINGS.monthly_rows_read, `rows read ${statsReads + writeReads} > ceiling`);
  assert.ok(CEILINGS.monthly_rows_written <= inc.d1_rows_written * frac);
  assert.ok(CEILINGS.monthly_rows_read <= inc.d1_rows_read * frac);
  const storageMb = (BUDGET.TABLE_MAX_ROWS.members * 400 + BUDGET.TABLE_MAX_ROWS.reports * 800 + BUDGET.COUNTER_ROWS_MAX * 120) / 1e6;
  assert.ok(storageMb <= CEILINGS.storage_mb && CEILINGS.storage_mb <= inc.d1_storage_mb * frac);
  assert.ok(BUDGET.STATS_CACHE_SECONDS >= 300, 'stats must be edge-cached for at least 5 minutes');
});

test('no paid or third-party services in code, pages or dependencies', () => {
  const pkg = readJSON('package.json');
  assert.deepEqual(Object.keys(pkg.dependencies || {}), [], 'runtime dependencies are not allowed; the Worker is plain JS');
  const front = readdirSync(join(ROOT, 'src/js')).map((f) => read(`src/js/${f}`)).join('\n');
  assert.doesNotMatch(front, /fetch\(\s*['"`]https?:/, 'browser code may only call this site');
  const headers = read('src/_headers');
  assert.match(headers, /connect-src 'self';/);
  assert.match(headers, /script-src 'self';/);
  for (const f of readdirSync(join(ROOT, 'src/pages'))) assert.doesNotMatch(read(`src/pages/${f}`), /<script[^>]+src=["']https?:/i, `${f}: no third-party scripts`);
  assert.ok(!readdirSync(ROOT).some((f) => /^(\.github)$/.test(f) && false));
  for (const wf of readdirSync(join(ROOT, '.github/workflows'))) {
    assert.doesNotMatch(read(`.github/workflows/${wf}`), /\bschedule:\s*\n\s*-\s*cron/, `${wf}: scheduled workflows could poll the site or DB`);
  }
});

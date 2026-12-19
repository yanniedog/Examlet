// Examlet API Worker. Static pages are served by Cloudflare's asset layer without
// running this code (wrangler.toml run_worker_first = ["/api/*"]). Only /api/* lands here.
// No cron, no scheduled jobs, no scans: every D1 call is a primary-key lookup from SQL.
import { SQL } from './sql.js';
import { BUDGET } from './budget.js';
import { validate, PUBLIC_METRICS, suppress } from './events.js';
import { handleAuth, isAuthEnabled, getSessionUser } from './auth.js';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const reply = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...headers } });
const fail = (status, code, message) => reply(status, { ok: false, error: { code, message } });
const today = () => new Date().toISOString().slice(0, 10);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/stats' && request.method === 'GET') return await stats(request, env, ctx);
      if (url.pathname === '/api/e' && request.method === 'POST') return await event(request, env);
      if (url.pathname.startsWith('/api/auth/')) {
        const authRes = await handleAuth(request, env);
        if (authRes) return authRes;
      }
      if (url.pathname === '/api/health') return reply(200, { ok: true });
      return fail(404, 'not_found', 'Not found.');
    } catch (err) {
      console.error('api error', err && err.message);
      return fail(500, 'server', 'Something went wrong. Please try again.');
    }
  },
};

async function event(request, env) {
  if (env.WRITES === 'off') return fail(503, 'paused', 'Sending is paused right now. Your progress is still saved on this device.');
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail(403, 'origin', 'Forbidden.');
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return fail(415, 'type', 'Send JSON.');
  const text = await request.text();
  if (text.length > BUDGET.MAX_BODY_BYTES) return fail(413, 'size', 'Too large.');
  if (env.WRITE_LIMIT) {
    const { success } = await env.WRITE_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' });
    if (!success) return fail(429, 'rate', 'Too many requests. Please wait a minute.');
  }
  let body;
  try { body = JSON.parse(text); } catch { return fail(400, 'json', 'Invalid JSON.'); }
  const now = new Date();
  const v = validate(body, now);
  if (v.error) return fail(400, 'invalid', v.error);

  if (body.kind === 'shadow' && isAuthEnabled(env)) {
    const user = await getSessionUser(request, env);
    if (!user) return fail(401, 'auth_required', 'Please sign in with Google to submit a Shadow Sitting score.');
  }

  // Daily site-wide write budget: one row, one write. Stops runaway writes cold.
  const admitted = await env.DB.prepare(SQL.budgetTick).bind(today(), BUDGET.DAILY_WRITE_EVENTS).first();
  if (!admitted) return fail(503, 'budget', 'Sending is paused until tomorrow. Your progress is still saved on this device.');

  const db = env.DB;
  const iso = now.toISOString();
  if (v.member) {
    const m = v.member;
    // Insert and count in one transaction, so concurrent sign-ups can never overshoot the cap.
    const [ins] = await db.batch([
      db.prepare(SQL.memberInsert).bind(m.email, m.exam, m.updates, m.results_email, m.terms, iso, BUDGET.TABLE_MAX_ROWS.members),
      db.prepare(SQL.counterAddIfInserted).bind('founding', 'count', ''),
    ]);
    if (ins.meta.changes !== 1) {
      const row = await db.prepare(SQL.counterGet).bind('founding', 'count', '').first();
      if ((row ? row.n : 0) >= BUDGET.TABLE_MAX_ROWS.members) return fail(503, 'full', 'The list is full for now. Please email us.');
    }
    return reply(200, { ok: true });
  }
  if (v.report) {
    const r = v.report;
    const [ins] = await db.batch([
      db.prepare(SQL.reportInsert).bind(r.item, r.problem, r.note, iso, BUDGET.TABLE_MAX_ROWS.reports),
      db.prepare(SQL.counterAddIfInserted).bind('rows', 'reports', ''),
    ]);
    if (ins.meta.changes !== 1) return fail(503, 'full', 'The report inbox is full. Please email us instead.');
    return reply(200, { ok: true });
  }
  await db.batch(v.counters.map(([metric, k1, k2]) => db.prepare(SQL.counterAdd).bind(metric, k1, k2)));
  return reply(200, { ok: true });
}

async function stats(request, env, ctx) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(new URL('/api/stats?policy=2', request.url).toString());
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const results = await env.DB.batch(PUBLIC_METRICS.map((m) => env.DB.prepare(SQL.countersFor).bind(m)));
  const rows = suppress(results.flatMap((r) => r.results || []));
  const res = reply(200, { ok: true, rows }, { 'cache-control': `public, max-age=${BUDGET.STATS_CACHE_SECONDS}` });
  if (cache) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

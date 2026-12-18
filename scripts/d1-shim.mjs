// Local stand-in for Cloudflare D1 over node:sqlite, for tests and `npm run dev`.
// Same API surface the Worker uses: prepare().bind().first()/run()/all(), batch().
// Counts rows read/written the way D1 bills them (approximately), so tests can assert budgets.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function createD1(root, file = ':memory:') {
  const db = new DatabaseSync(file);
  const dir = join(root, 'migrations');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) db.exec(readFileSync(join(dir, f), 'utf8'));
  const usage = { queries: 0, rowsWritten: 0, statements: [] };
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    _exec(mode) {
      usage.queries += 1;
      usage.statements.push(sql);
      const s = db.prepare(sql);
      const returns = /\bRETURNING\b|^\s*SELECT/i.test(sql);
      if (returns) {
        const rows = s.all(...args);
        if (!/^\s*SELECT/i.test(sql)) usage.rowsWritten += rows.length;
        return { results: rows, meta: { changes: /^\s*SELECT/i.test(sql) ? 0 : rows.length } };
      }
      const r = s.run(...args);
      usage.rowsWritten += Number(r.changes);
      return { results: [], meta: { changes: Number(r.changes) } };
    },
    async first() { return this._exec('first').results[0] ?? null; },
    async all() { return this._exec('all'); },
    async run() { return this._exec('run'); },
  });
  return {
    prepare: (sql) => stmt(sql),
    async batch(list) {
      db.exec('BEGIN');
      try { const out = list.map((s) => s._exec('batch')); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    usage,
    raw: db,
  };
}

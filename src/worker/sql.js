// Every SQL statement the Worker may run. Nothing else is allowed (CI checks that the
// Worker only calls db.prepare(SQL.x) and that no statement here scans a table).
export const SQL = Object.freeze({
  // Admits one event and returns the new count, or returns no row (and writes nothing) once today's budget is spent.
  budgetTick: `INSERT INTO budget (id, day, n) VALUES (1, ?1, 1)
    ON CONFLICT (id) DO UPDATE SET n = CASE WHEN budget.day = excluded.day THEN budget.n + 1 ELSE 1 END, day = excluded.day
    WHERE budget.day <> excluded.day OR budget.n < ?2
    RETURNING n`,
  // Runs in the same batch (one transaction) straight after a capped insert: counts the row only if it was inserted.
  counterAddIfInserted: `INSERT INTO counters (metric, k1, k2, n) SELECT ?1, ?2, ?3, 1 WHERE changes() = 1
    ON CONFLICT (metric, k1, k2) DO UPDATE SET n = counters.n + 1`,
  counterAdd: `INSERT INTO counters (metric, k1, k2, n) VALUES (?1, ?2, ?3, 1)
    ON CONFLICT (metric, k1, k2) DO UPDATE SET n = counters.n + 1`,
  counterGet: `SELECT n FROM counters WHERE metric = ?1 AND k1 = ?2 AND k2 = ?3`,
  countersFor: `SELECT metric, k1, k2, n FROM counters WHERE metric = ?1`,
  memberInsert: `INSERT INTO members (email, exam, updates, results_email, terms, created)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6
    WHERE COALESCE((SELECT n FROM counters WHERE metric = 'founding' AND k1 = 'count' AND k2 = ''), 0) < ?7
    ON CONFLICT (email) DO NOTHING`,
  reportInsert: `INSERT INTO reports (item, problem, note, created)
    SELECT ?1, ?2, ?3, ?4
    WHERE COALESCE((SELECT n FROM counters WHERE metric = 'rows' AND k1 = 'reports' AND k2 = ''), 0) < ?5`,
});

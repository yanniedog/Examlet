-- Examlet D1 schema. Deliberately tiny: aggregate counters plus two capped tables.
-- Every query in src/worker/sql.js is a primary-key lookup (CI rejects table scans).
-- Row caps live in src/worker/budget.js and are enforced in SQL on every insert.

-- Aggregate counts only. Keys are validated against fixed allowlists, so the
-- number of rows is bounded by construction (see budget.js COUNTER_ROWS_MAX).
CREATE TABLE counters (
  metric TEXT NOT NULL,
  k1 TEXT NOT NULL DEFAULT '',
  k2 TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (metric, k1, k2)
) WITHOUT ROWID;

-- Founding-member sign-ups. Capped.
CREATE TABLE members (
  email TEXT PRIMARY KEY,
  exam TEXT NOT NULL,
  updates INTEGER NOT NULL,
  results_email INTEGER NOT NULL,
  terms TEXT NOT NULL,
  created TEXT NOT NULL
) WITHOUT ROWID;

-- Error reports on our own items. Capped.
CREATE TABLE reports (
  id INTEGER PRIMARY KEY,
  item TEXT NOT NULL,
  problem TEXT NOT NULL,
  note TEXT NOT NULL,
  created TEXT NOT NULL
);

-- One row, forever: today's write count, for the daily write budget.
CREATE TABLE budget (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  day TEXT NOT NULL,
  n INTEGER NOT NULL
);

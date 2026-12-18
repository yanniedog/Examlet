// Hard usage budget for the Worker and D1. CI (tests/unit/cost-guard.test.mjs) fails
// any change that raises these past the ceilings, adds a table, or adds a query that scans.
// Workers Paid includes per month: 10M requests, 25B D1 rows read, 50M D1 rows written, 5 GB.
export const BUDGET = Object.freeze({
  DAILY_WRITE_EVENTS: 5000,        // all write requests per UTC day, site-wide; then writes pause until tomorrow
  MAX_ROWS_PER_EVENT: 25,          // a self-rating touches at most 20 counters + 1 budget row
  WRITES_PER_IP_PER_MIN: 10,       // Workers rate-limit binding (no storage, not billed as D1)
  MAX_BODY_BYTES: 4096,
  STATS_CACHE_SECONDS: 300,        // /api/stats is cached at the edge; D1 is read at most once per 5 min per location
  TABLE_MAX_ROWS: Object.freeze({ members: 5000, reports: 2000, budget: 1 }),
  COUNTER_ROWS_MAX: 2000,          // bounded by allowlists; checked in CI
});

// Ceilings the CI cost guard compares against (worst case stays far under the included quota).
export const CEILINGS = Object.freeze({
  monthly_rows_written: 5_000_000, // 10% of included 50M
  monthly_rows_read: 2_500_000_000, // 10% of included 25B
  storage_mb: 50,
});

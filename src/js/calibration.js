// Calibration maths for the public report. Pure functions over aggregate counts,
// so the report never needs per-person rows.

export const READINESS_MODEL = {
  version: 'r1',
  frozen: '2026-12-18',
  // Readiness band -> stated probability used ONLY to score the model (Brier).
  // Frozen before any results are known; changing it requires a new version.
  band_probability: { '0-39': 0.45, '40-49': 0.6, '50-59': 0.72, '60-69': 0.82, '70-79': 0.9, '80-100': 0.95 },
  base_rate: 0.81, // RACGP AKT pass rate, recent sittings (public results).
};

export const BAND_ORDER = ['0-39', '40-49', '50-59', '60-69', '70-79', '80-100'];

/**
 * @param {Record<string,{n:number,pass:number}>} bands counts per readiness band
 * @returns {{n:number, fails:number, brier:number|null, brier_base:number|null, auc:number|null}}
 */
export function calibrationStats(bands, model = READINESS_MODEL) {
  let n = 0;
  let fails = 0;
  let brier = 0;
  let brierBase = 0;
  for (const band of BAND_ORDER) {
    const b = bands[band];
    if (!b || !b.n) continue;
    const p = model.band_probability[band];
    const pass = b.pass;
    const fail = b.n - b.pass;
    n += b.n;
    fails += fail;
    brier += pass * (1 - p) ** 2 + fail * p ** 2;
    brierBase += pass * (1 - model.base_rate) ** 2 + fail * model.base_rate ** 2;
  }
  if (!n) return { n: 0, fails: 0, brier: null, brier_base: null, auc: null };
  // AUC from ordered bands (ties count half): P(score_pass > score_fail).
  let auc = null;
  const passes = n - fails;
  if (passes && fails) {
    let failsBelow = 0;
    let sum = 0;
    for (const band of BAND_ORDER) {
      const b = bands[band];
      if (!b || !b.n) continue;
      const fail = b.n - b.pass;
      sum += b.pass * (failsBelow + fail / 2);
      failsBelow += fail;
    }
    auc = sum / (passes * fails);
  }
  const r = (x) => (x === null ? null : Math.round(x * 1000) / 1000);
  return { n, fails, brier: r(brier / n), brier_base: r(brierBase / n), auc: r(auc) };
}

/** The alpha's success test (founder-approved, Dec 2026). */
export const SUCCESS_TEST = { min_linked_results: 150, min_fails: 20, auc_min: 0.7, brier_must_beat_base: true };

export function successTest(stats) {
  return stats.n >= SUCCESS_TEST.min_linked_results
    && stats.fails >= SUCCESS_TEST.min_fails
    && stats.auc !== null && stats.auc >= SUCCESS_TEST.auc_min
    && stats.brier !== null && stats.brier < stats.brier_base;
}

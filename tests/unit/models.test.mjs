import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INVARIANTS, netPerSale, PLANNED_PRICES } from '../../src/economics/pricing.mjs';
import { calibrationStats, successTest, READINESS_MODEL } from '../../src/js/calibration.js';

test('economics invariants hold', () => {
  for (const inv of INVARIANTS) assert.ok(inv.check(), `${inv.id}: ${inv.description}`);
});

test('net per sale after GST and card fees', () => {
  assert.equal(netPerSale(349).toFixed(2), '311.21');
  assert.ok(PLANNED_PRICES.every((p) => p.price_aud > 0));
});

test('calibration maths on a known distribution', () => {
  const bands = { '0-39': { n: 10, pass: 4 }, '40-49': { n: 15, pass: 9 }, '50-59': { n: 20, pass: 15 }, '60-69': { n: 25, pass: 22 }, '70-79': { n: 20, pass: 19 }, '80-100': { n: 10, pass: 10 } };
  const s = calibrationStats(bands);
  assert.equal(s.n, 100);
  assert.equal(s.fails, 21);
  assert.ok(s.auc > 0.7 && s.auc < 0.85, `auc ${s.auc}`);
  assert.ok(s.brier < s.brier_base, 'informative bands beat the base rate');
  assert.equal(READINESS_MODEL.base_rate, 0.81);
  assert.equal(successTest(s), false, "needs 150 linked results");
});

test('a useless score does not pass', () => {
  const flat = Object.fromEntries(['0-39', '40-49', '50-59', '60-69', '70-79', '80-100'].map((b) => [b, { n: 30, pass: 24 }]));
  const s = calibrationStats(flat);
  assert.ok(Math.abs(s.auc - 0.5) < 0.01);
  assert.equal(successTest(s), false);
});

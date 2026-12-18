// Public pricing facts. The pricing page renders ONLY from this module, and
// tests/unit/economics.test.mjs enforces the invariants below. The full
// financial model (market sizes, projections) is private and lives outside the repo.

/** Planned paid prices (AUD incl. GST). Not charged during the free alpha. */
export const PLANNED_PRICES = [
  { id: 'akt', label: 'RACGP AKT', price_aud: 349, period: 'Per exam cycle' },
  { id: 'stamps', label: 'ACRRM StAMPS', price_aud: 449, period: 'Per exam cycle' },
];

/** Competitor prices shown for comparison: public list prices, checked on the date given. */
export const INCUMBENTS = [
  { id: 'emedici-gp', name: 'eMedici GP exam bank', exam: 'akt', price_aud_low: 499.99, price_aud_high: 499.99, basis: '3 months', checked: '2026-12-18' },
  { id: 'gpex', name: 'GPEx AKT and KFP bundle', exam: 'akt', price_aud_low: 880, price_aud_high: 880, basis: 'Bundle', checked: '2026-12-18' },
  { id: 'passgp', name: 'PassGP exam bank', exam: 'akt', price_aud_low: 895, price_aud_high: 1995, basis: '3 to 12 months', checked: '2026-12-18' },
  { id: 'acrrm-stamps-mock', name: 'ACRRM StAMPS mock exam', exam: 'stamps', price_aud_low: 1545, price_aud_high: 1545, basis: 'One mock', checked: '2026-12-18' },
];

export const FOUNDING = { limit: 100, price_aud: 0, note: 'Free for life for as long as Examlet operates the service' };

/**
 * Cash contributor pool: none. The approved model rewards contributors with a personal post-mortem,
 * not a revenue share, so this stays 0 (kept so the margin-floor invariant reads the same).
 */
export const CONTRIBUTOR_POOL_SHARE = 0;
export const CONTRIBUTOR_POOL_CAP_OF_NET = 0.30;

/** Spend triggers: nothing paid is switched on before revenue covers it. */
export const SPEND_TRIGGERS = [
  { resource: 'Cloudflare usage beyond included Workers Paid quotas', trigger: 'Never before revenue. Hard caps in src/worker/budget.js keep Examlet under 10% of the included quota; raising them needs AU$1,000 cumulative revenue' },
  { resource: 'Runtime LLM calls (AI examiner, tagging)', trigger: 'AU$5,000 cumulative revenue and a per-user cost under 1% of price' },
  { resource: 'Transactional email service', trigger: 'Paid plans launch (magic links needed)' },
];

const GST_DIVISOR = 11;
const STRIPE_DOMESTIC = { pct: 0.0165, fixed: 0.30 };

/** Net revenue (AUD) after GST and Stripe domestic card fees. */
export function netPerSale(priceInclGst) {
  const exGst = priceInclGst - priceInclGst / GST_DIVISOR;
  const fee = priceInclGst * STRIPE_DOMESTIC.pct + STRIPE_DOMESTIC.fixed;
  return Math.round((exGst - fee) * 100) / 100;
}

export const INVARIANTS = [
  {
    id: 'below-incumbents',
    description: 'Each planned price is below every incumbent price for the same exam',
    check: () => PLANNED_PRICES.every((p) => INCUMBENTS.filter((c) => c.exam === p.id).every((c) => p.price_aud < c.price_aud_low)),
  },
  {
    id: 'pool-capped',
    description: 'Contributor pool share never exceeds its cap',
    check: () => CONTRIBUTOR_POOL_SHARE <= CONTRIBUTOR_POOL_CAP_OF_NET,
  },
  {
    id: 'margin-floor',
    description: 'After card fees and the contributor pool, at least 70% of the ex-GST price remains',
    check: () => PLANNED_PRICES.every((p) => netPerSale(p.price_aud) * (1 - CONTRIBUTOR_POOL_SHARE) >= 0.70 * (p.price_aud / 1.1)),
  },
  {
    id: 'founding-free',
    description: 'Founding members pay nothing',
    check: () => FOUNDING.price_aud === 0 && FOUNDING.limit > 0,
  },
];

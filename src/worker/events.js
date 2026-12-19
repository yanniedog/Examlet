// Validation for every write. Each event maps to a fixed, allowlisted set of counter keys,
// so the counters table cannot grow without bound however much traffic arrives.
import site from '../../content/site.json' with { type: 'json' };
import units from '../../content/akt/units.json' with { type: 'json' };
import guards from '../../content/legal/guards.json' with { type: 'json' };

import { BAND_ORDER } from '../js/calibration.js';
import { inWindow } from '../js/windows.js';

export const READINESS_BANDS = [...BAND_ORDER, 'insufficient'];
const UNIT_IDS = new Set(units.units.map((u) => u.id));
const EXAM_IDS = new Set(site.exams.map((e) => e.id));
const AKT_BANDS = site.exams.find((e) => e.id === 'racgp-akt').bands;
const REPORT_PROBLEMS = new Set(['incorrect-answer', 'outdated-guideline', 'unclear-wording', 'typo', 'other']);
const INTENTS = new Set(['preorder-akt', 'preorder-stamps', 'support']);
const PMF = new Set(['very', 'somewhat', 'not', 'na']);
const RESULTS = new Set(['pass', 'fail', 'withheld']);
const ITEM_ID = /^(?:(?:akt|kfp)-(?:[a-z]{2,4}-)?\d{3,4}|akt-r[1-6]-\d{2}|stamps-[a-z0-9]{1,4}-?\d{2})$/;
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}$/;
const PII = [/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, /\b(?:\+?61|0)[2-478](?:[ -]?\d){8}\b/, /\b\d{3}[ -]?\d{3}[ -]?\d{3}\b/];
const detector = guards.debrief_item_detector;

/** Public metrics returned by /api/stats; everything else stays private. */
export const PUBLIC_METRICS = Object.freeze([
  'founding',
  `shadow:${site.shadow.id}`,
  `self_rating:${site.debrief.self_rating.sitting}`,
  `outcome:${site.debrief.outcome.sitting}`,
]);

/** k-anonymity: drop every cell of a group (metric, k1) whose total is below k. */
export function suppress(rows, now = new Date()) {
  const { id, closes, min_n_for_percentile: minimum } = site.shadow;
  // Writes include the closing instant. Count submissions across score buckets.
  const closed = typeof closes === 'string' && now.getTime() > Date.parse(closes);
  const canPublish = closed && typeof id === 'string' && id.trim() !== '' && Number.isSafeInteger(minimum) && minimum >= 30;
  const k = site.debrief.k_threshold;
  const totals = new Map();
  for (const r of rows) totals.set(`${r.metric}|${r.k1}`, (totals.get(`${r.metric}|${r.k1}`) || 0) + r.n);
  return rows.filter((r) => {
    const total = totals.get(`${r.metric}|${r.k1}`);
    if (r.metric.startsWith('shadow:')) {
      return canPublish && r.metric === `shadow:${id}` && r.k1 === '' &&
        Number.isSafeInteger(total) && total >= minimum;
    }
    return !/^(self_rating|outcome):/.test(r.metric) || total >= k;
  });
}

const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);

export function itemLike(text) {
  return detector.patterns.reduce((s, p) => s + (new RegExp(p.pattern, 'i').test(text) ? p.weight : 0), 0) >= detector.reject_threshold;
}

/** Returns { error } or one of { member }, { report }, { counters: [[metric, k1, k2], ...] }. */
export function validate(b, now = new Date()) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { error: 'Invalid request.' };
  switch (b.kind) {
    case 'founding': {
      const email = str(b.email, 254);
      if (!email || !EMAIL.test(email)) return { error: 'Enter a valid email address.' };
      if (b.adult !== true) return { error: 'Please confirm you are 18 or older.' };
      if (!EXAM_IDS.has(b.exam)) return { error: 'Choose an exam.' };
      const terms = str(b.terms, 40);
      if (!terms) return { error: 'Invalid request.' };
      return { member: { email: email.toLowerCase(), exam: b.exam, updates: b.updates === true ? 1 : 0, results_email: b.results_email === true ? 1 : 0, terms } };
    }
    case 'report': {
      const note = typeof b.note === 'string' ? b.note.trim() : '';
      if (!ITEM_ID.test(String(b.item)) || !REPORT_PROBLEMS.has(b.problem) || note.length > 280) return { error: 'Invalid report.' };
      if (PII.some((re) => re.test(note))) return { error: 'Please remove contact details or other personal information from the note.' };
      if (itemLike(note)) return { error: 'That note looks like it describes an exam question. Please describe only the problem with our item.' };
      return { report: { item: b.item, problem: b.problem, note } };
    }
    case 'shadow': {
      const s = site.shadow;
      const pct = Number(b.pct);
      if (b.sitting !== s.id || !Number.isInteger(pct) || pct < 0 || pct > 100) return { error: 'Invalid request.' };
      if (now < new Date(s.opens) || now > new Date(s.closes)) return { error: 'The Shadow Sitting is not open.' };
      return { counters: [[`shadow:${s.id}`, '', String(pct - (pct % 2)).padStart(3, '0')]] };
    }
    case 'self-rating': {
      const c = site.debrief.self_rating;
      if (!c.enabled || b.sitting !== c.sitting || !inWindow(c, now)) return { error: 'The self-rating is not open.' };
      const r = b.ratings && typeof b.ratings === 'object' ? Object.entries(b.ratings) : [];
      if (!r.length || r.length > UNIT_IDS.size || r.some(([u, v]) => !UNIT_IDS.has(u) || ![1, 2, 3, 4, 5].includes(v))) return { error: 'Invalid ratings.' };
      return { counters: r.map(([u, v]) => [`self_rating:${c.sitting}`, u, String(v)]) };
    }
    case 'study': {
      const c = site.debrief.study_survey;
      if (!c.enabled || b.sitting !== c.sitting || !inWindow(c, now)) return { error: 'The survey is not open.' };
      const qs = new Map(c.questions.map((q) => [q.id, new Set(q.options)]));
      const a = b.answers && typeof b.answers === 'object' ? Object.entries(b.answers) : [];
      if (!a.length || a.length > qs.size || a.some(([q, v]) => !qs.get(q)?.has(v))) return { error: 'Invalid answers.' };
      return { counters: a.map(([q, v]) => [`study:${c.sitting}`, q, v]) };
    }
    case 'outcome': {
      const c = site.debrief.outcome;
      const bands = new Set([...AKT_BANDS, 'none']);
      if (!c.enabled || b.sitting !== c.sitting || !inWindow(c, now)) return { error: 'Results reporting is not open.' };
      if (!RESULTS.has(b.result) || !bands.has(b.band) || !READINESS_BANDS.includes(b.readiness_band)) return { error: 'Invalid result.' };
      return { counters: [[`outcome:${c.sitting}`, b.readiness_band, b.result], [`outcome_band:${c.sitting}`, b.readiness_band, b.band]] };
    }
    case 'intent':
      return INTENTS.has(b.intent) ? { counters: [['intent', b.intent, '']] } : { error: 'Invalid request.' };
    case 'pmf':
      return PMF.has(b.answer) ? { counters: [['pmf', b.answer, '']] } : { error: 'Invalid request.' };
    default:
      return { error: 'Invalid request.' };
  }
}

/** Upper bound on counter rows these allowlists can ever create (checked in CI). */
export function maxCounterRows() {
  const bands = AKT_BANDS.length + 1;
  const study = site.debrief.study_survey.questions.reduce((t, q) => t + q.options.length, 0);
  return 2 /* founding, rows:reports */ + 51 /* shadow buckets */ + UNIT_IDS.size * 5 + study
    + READINESS_BANDS.length * RESULTS.size + READINESS_BANDS.length * bands + INTENTS.size + PMF.size;
}

import { selectBank } from './shadow-pool.js';
// Founding sign-up, pre-exam self-rating, post-exam study survey, results report,
// personal post-mortem and the public calibration report.
import { inWindow } from './windows.js';
import { getAuth } from './auth.js';
import { calibrationStats, READINESS_MODEL, BAND_ORDER } from './calibration.js';
import { $, el, clear, store, getData, submit, getStats, setStatus, setWidth, getSnapshot, snapshotReadiness } from './core.js';

const fmtDate = (d) => new Date(`${d}T12:00:00+11:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
const open = (cfg, now = Date.now()) => cfg.enabled && inWindow(cfg, now);
const preview = () => new URLSearchParams(location.search).has('preview');

const NET_ERR = 'Could not send. Check your connection and try again.';
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}$/;

function founding(form) {
  const status = $('[data-status]', form);
  getAuth().then((auth) => {
    if (auth.user?.email && form.elements.email && !form.elements.email.value) {
      form.elements.email.value = auth.user.email;
    }
  }).catch(() => {});
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('button[type="submit"]', form);
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim().toLowerCase();
    if (!EMAIL.test(email)) { setStatus(status, 'Enter a valid email address.', 'bad'); form.elements.email.focus(); return; }
    if (data.get('adult') !== 'on') { setStatus(status, 'Examlet is for adults. Please confirm you are 18 or older.', 'bad'); return; }
    btn.disabled = true;
    setStatus(status, 'Joining…');
    const res = await submit({
      kind: 'founding', exam: String(data.get('exam_id') || ''), email, adult: true,
      updates: data.get('updates') === 'on', results_email: data.get('results_email') === 'on', terms: 'alpha-2026-12-19',
    });
    btn.disabled = false;
    if (!res.ok) { setStatus(status, res.error || NET_ERR, 'bad'); return; }
    store.set('founding', { email, at: new Date().toISOString() });
    setStatus(status, 'You are in. Founding places go in sign-up order; if you are in the first 100 we will confirm by email. Free for life, for as long as Examlet runs.', 'good');
    form.reset();
  });
}

async function foundingCounter(node) {
  const [stats, site] = await Promise.all([getStats(), getData('site')]);
  if (!stats) return;
  const joined = stats.get('founding', 'count');
  node.textContent = `${Math.max(0, site.founding_limit - joined)} of ${site.founding_limit} founding places left`;
}

function selfRating(root, site, units) {
  const cfg = site.debrief.self_rating;
  const key = `self-rating:${cfg.exam_id}:${cfg.sitting}`;
  if (!open(cfg) && !preview()) {
    clear(root).append(el('div', { class: 'note' }, el('p', { text: `The pre-exam self-rating opens ${fmtDate(cfg.opens)} and closes ${fmtDate(cfg.closes)}, before the AKT. It asks only how prepared you feel in each curriculum area.` })));
    return;
  }
  if (store.get(key, false)) { clear(root).append(el('p', { class: 'status status-good', text: 'Thanks, your self-rating is in.' })); return; }
  const rows = units.units.map((u) => {
    const sel = el('select', { id: `sr-${u.id}`, name: u.id },
      el('option', { value: '', text: 'Skip' }),
      [['1', '1: Not prepared'], ['2', '2'], ['3', '3: Somewhat'], ['4', '4'], ['5', '5: Very prepared']].map(([v, t]) => el('option', { value: v, text: t })));
    return el('div', { class: 'domain-row' }, el('label', { for: `sr-${u.id}`, text: u.label }), sel);
  });
  const status = el('p', { class: 'status', role: 'status' });
  const btn = el('button', { class: 'btn', type: 'submit', text: 'Send my self-rating' });
  const ack = el('input', { type: 'checkbox', name: 'ack', id: 'sr-ack' });
  const form = el('form', {}, rows,
    el('label', { class: 'check', for: 'sr-ack' }, ack, ' I understand this check-in asks only how prepared I feel for each curriculum domain, not about any question, case or wording.'),
    el('div', { class: 'toolbar' }, btn), status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!ack.checked) { setStatus(status, 'Please tick the box to confirm.', 'bad'); ack.focus(); return; }
    const ratings = units.units.map((u) => ({ unit_id: u.id, prepared: Number(form.elements[u.id].value) })).filter((r) => r.prepared);
    if (!ratings.length) { setStatus(status, 'Rate at least one area, or skip this form.', 'bad'); return; }
    btn.disabled = true;
    const res = await submit({ kind: 'self-rating', sitting: cfg.sitting, ratings: Object.fromEntries(ratings.map((r) => [r.unit_id, r.prepared])) });
    if (res.ok) { store.set(key, true); setStatus(status, 'Thanks. Good luck on the day.', 'good'); }
    else { setStatus(status, res.error || NET_ERR, 'bad'); btn.disabled = false; }
  });
  clear(root).append(form);
}

function studySurvey(root, site) {
  const cfg = site.debrief.study_survey;
  const key = `study:${cfg.exam_id}:${cfg.sitting}`;
  if (!open(cfg) && !preview()) {
    clear(root).append(el('div', { class: 'note' }, el('p', { text: `The study survey opens ${fmtDate(cfg.opens)}, the day after the AKT. It asks how you prepared, never about the exam itself.` })));
    return;
  }
  if (store.get(key, false)) { clear(root).append(el('p', { class: 'status status-good', text: 'Thanks, your answers are in.' })); return; }
  const fields = cfg.questions.map((q) => el('div', { class: 'field' },
    el('label', { for: `st-${q.id}`, text: q.label }),
    el('select', { id: `st-${q.id}`, name: q.id }, el('option', { value: '', text: 'Choose…' }), q.options.map((o) => el('option', { value: o, text: o })))));
  const status = el('p', { class: 'status', role: 'status' });
  const btn = el('button', { class: 'btn', type: 'submit', text: 'Send' });
  const form = el('form', {}, fields, btn, status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const answers = Object.fromEntries(cfg.questions.map((q) => [q.id, form.elements[q.id].value]).filter(([, v]) => v));
    if (!Object.keys(answers).length) { setStatus(status, 'Answer at least one question.', 'bad'); return; }
    btn.disabled = true;
    const res = await submit({ kind: 'study', sitting: cfg.sitting, answers });
    if (res.ok) { store.set(key, true); setStatus(status, 'Thanks. If you need to resit, your progress is still here on this device.', 'good'); }
    else { setStatus(status, res.error || NET_ERR, 'bad'); btn.disabled = false; }
  });
  clear(root).append(form);
}

async function postMortem(root, bank, result, cal, snap) {
  const h = store.get('akt-history', {});
  const unitOf = Object.fromEntries(bank.items.map((i) => [i.id, i.unit]));
  const per = {};
  for (const [id, r] of Object.entries(h)) {
    const u = unitOf[id];
    if (!u) continue;
    const p = per[u] || (per[u] = { seen: 0, right: 0 });
    p.seen += r.seen;
    p.right += r.right;
  }
  const weakest = Object.entries(per).filter(([, p]) => p.seen >= 2).sort((a, b) => a[1].right / a[1].seen - b[1].right / b[1].seen).slice(0, 5);
  const bars = el('div', { class: 'bars' }, weakest.map(([u, p]) => {
    const b = el('span');
    setWidth(b, (100 * p.right) / p.seen);
    return el('div', { class: 'bar-row' }, el('span', { text: u }), el('div', { class: 'bar', 'aria-hidden': 'true' }, b), el('span', { text: `${Math.round((100 * p.right) / p.seen)}%` }));
  }));
  const row = cal?.rows?.find((r) => r.readiness_band === snap?.band);
  clear(root).append(el('section', { class: 'card' },
    el('h2', { tabindex: '-1', text: 'Your post-mortem' }),
    el('p', { text: `Readiness before the exam: ${snap?.score ?? 'not enough answers'}${snap?.band && snap.band !== 'insufficient' ? ` (band ${snap.band})` : ''}. Result reported: ${result}.` }),
    row ? el('p', { text: `People in your readiness band so far: ${row.pass_rate}% passed (n = ${row.n}).` })
      : el('p', { class: 'muted', text: 'Cohort comparison appears once enough people in your band have reported.' }),
    weakest.length ? el('div', {}, el('h3', { text: 'Where you dropped the most marks in practice' }), bars) : null,
    el('h3', { text: 'Your next plan' }),
    el('ul', {},
      el('li', { text: 'Revise your weakest areas first with explanations on.' }),
      el('li', { text: 'Do one timed 50-question simulation a week until the next sitting.' }),
      el('li', { text: 'Keep your browser data: your history and readiness stay on this device.' })),
    el('div', { class: 'row' }, el('a', { class: 'btn', href: '/practice?mode=tutor', text: 'Practise weak areas' }), el('a', { class: 'btn btn-ghost', href: '/calibration', text: 'See the calibration report' }))));
  root.querySelector('h2').focus();
}

function outcome(root, site, bank) {
  const cfg = site.debrief.outcome;
  const exam = site.exams.find((e) => e.id === cfg.exam_id);
  const key = `outcome:${cfg.exam_id}:${cfg.sitting}`;
  if (!open(cfg) && !preview()) {
    clear(root).append(el('div', { class: 'note' }, el('p', { text: `Results reports open ${fmtDate(cfg.opens)}, once RACGP releases results. You'll be able to add your result and score band, and get a personal post-mortem.` })));
    return;
  }
  // Only a score frozen before the exam counts. Without one, the result is linked as 'insufficient' and left out of calibration.
  const snap = getSnapshot(cfg.exam_id, cfg.sitting) || { score: null, band: 'insufficient' };
  const result = el('select', { id: 'oc-result', name: 'result', required: true }, el('option', { value: '', text: 'Choose…' }),
    [['pass', 'Pass'], ['fail', 'Fail'], ['withheld', 'Prefer not to say']].map(([v, t]) => el('option', { value: v, text: t })));
  const band = el('select', { id: 'oc-band', name: 'band' }, el('option', { value: 'none', text: 'Prefer not to say' }), exam.bands.map((b) => el('option', { value: b, text: b })));
  const status = el('p', { class: 'status', role: 'status' });
  const btn = el('button', { class: 'btn', type: 'submit', text: 'Add my result' });
  const form = el('form', {},
    el('div', { class: 'field' }, el('label', { for: 'oc-result', text: 'Your AKT result' }), result),
    el('div', { class: 'field' }, el('label', { for: 'oc-band', text: 'Your score band (from your results letter)' }), band),
    el('p', { class: 'muted small', text: snap.band === 'insufficient' ? 'No readiness score was saved on this device before the exam, so your result is counted but left out of the calibration report. Stored only as anonymous counts, never linked to your email.' : `Sent with it: your readiness band before the exam (${snap.band}). Stored only as anonymous counts, never linked to your email.` }),
    btn, status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!result.value) { setStatus(status, 'Choose your result, or "Prefer not to say".', 'bad'); result.focus(); return; }
    btn.disabled = true;
    const res = await submit({ kind: 'outcome', sitting: cfg.sitting, result: result.value, band: band.value, readiness_band: snap.band });
    if (!res.ok) { setStatus(status, res.error || NET_ERR, 'bad'); btn.disabled = false; return; }
    store.set(key, { result: result.value });
    postMortem(root, bank, result.value === 'withheld' ? 'not shared' : result.value, await calibration(site), snap);
  });
  const prev = store.get(key, null);
  if (prev) { calibration(site).then((c) => postMortem(root, bank, prev.result, c, snap)); return; }
  clear(root).append(form);
}

/** Calibration from the public aggregate stats (outcome,<readiness band>,<pass|fail>,n). */
async function calibration(site) {
  const stats = await getStats();
  const k = site.debrief.calibration_k;
  const bands = {};
  for (const r of stats ? stats.all(`outcome:${site.debrief.outcome.sitting}`) : []) {
    if (r.k2 === 'withheld') continue;
    const b = bands[r.k1] || (bands[r.k1] = { n: 0, pass: 0 });
    b.n += r.n;
    if (r.k2 === 'pass') b.pass += r.n;
  }
  const st = calibrationStats(bands);
  const enough = st.n >= k;
  return {
    sitting: site.debrief.outcome.sitting, k, model: READINESS_MODEL.version, base_rate: READINESS_MODEL.base_rate,
    reports: enough ? st.n : null, brier: st.brier, brier_base: st.brier_base, auc: st.auc,
    rows: BAND_ORDER.filter((band) => bands[band] && bands[band].n >= k)
      .map((band) => ({ readiness_band: band, n: bands[band].n, pass_rate: Math.round((100 * bands[band].pass) / bands[band].n) })),
  };
}

async function calibrationReport(root, site) {
  const c = await calibration(site);
  if (!c.reports) {
    clear(root).append(el('div', { class: 'note' }, el('p', { text: `No report yet for AKT ${c.sitting}. It is published once at least ${c.k} people have added their results, and each readiness band is shown only when it has ${c.k} or more reports.` })));
    return;
  }
  const rows = c.rows.map((r) => {
    const b = el('span');
    setWidth(b, r.pass_rate);
    return el('div', { class: 'bar-row' }, el('span', { text: `Readiness ${r.readiness_band}` }), el('div', { class: 'bar', 'aria-hidden': 'true' }, b), el('span', { text: `${r.pass_rate}%` }));
  });
  clear(root).append(
    el('div', { class: 'grid' },
      el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Results reported' }), el('p', { class: 'stat', text: String(c.reports) })),
      el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Brier score (lower is better)' }), el('p', { class: 'stat', text: String(c.brier) }), el('p', { class: 'muted', text: `Base-rate guess (${Math.round(c.base_rate * 100)}% pass): ${c.brier_base}` })),
      el('div', { class: 'card' }, el('p', { class: 'muted', text: 'AUC (0.5 = chance)' }), el('p', { class: 'stat', text: c.auc === null ? 'n/a' : String(c.auc) }))),
    el('h2', { text: 'Pass rate by readiness band' }),
    el('div', { class: 'bars' }, rows),
    el('p', { class: 'muted', text: `Readiness model ${c.model}. Self-reported, opt-in results; bands with fewer than ${c.k} reports are hidden.` }));
}

function intents() {
  for (const b of document.querySelectorAll('[data-intent]')) {
    b.addEventListener('click', async () => {
      const kind = b.dataset.intent;
      const note = b.parentElement.querySelector('[data-intent-status]');
      if (store.get(`intent:${kind}`, false)) { if (note) setStatus(note, 'Already counted. Thank you.', 'good'); return; }
      const res = await submit({ kind: 'intent', intent: kind });
      store.set(`intent:${kind}`, true);
      if (note) setStatus(note, res.ok ? 'Counted. Nothing is charged. We will email founding members before paid plans start.' : 'Thanks. Nothing is charged.', res.ok ? 'good' : '');
    });
  }
}

async function init() {
  intents();
  const f = $('[data-founding-form]');
  if (f) founding(f);
  const counter = $('[data-founding-counter]');
  if (counter) foundingCounter(counter);
  const need = $('[data-self-rating], [data-study], [data-outcome], [data-calibration]');
  if (!need) return;
  const [site, units, bank] = await Promise.all([getData('site'), getData('akt-units'), getData('akt-items')]);
  snapshotReadiness(selectBank(bank, site.shadow, false), site);
  const sr = $('[data-self-rating]');
  if (sr) selfRating(sr, site, units);
  const st = $('[data-study]');
  if (st) studySurvey(st, site);
  const oc = $('[data-outcome]');
  if (oc) outcome(oc, site, bank);
  const cal = $('[data-calibration]');
  if (cal) calibrationReport(cal, site);
}

init().catch(() => { /* forms degrade to their static notes */ });

import { referenceURL } from './reference.js';
import { currentSitting, editorialDate } from './calendar.js';
// Shared helpers. No innerHTML anywhere: the CSP enforces Trusted Types.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Build an element: el('button', {class: 'btn', onclick: fn}, 'Label', child) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  append(node, ...children);
  return node;
}

/** Append children, skipping null/false so optional nodes never become the text "null". */
export function append(node, ...children) {
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

// Keep incomplete legacy citations readable without linking to a homepage or unsafe URL.
export function sourceList(sources) {
  return el('p', { class: 'small' }, el('strong', { text: 'Sources: ' }),
    sources.flatMap(({ title, publisher, version, url }, i) => {
      const ref = referenceURL(url);
      const label = ref
        ? el('a', { href: ref.href, target: '_blank', rel: 'noopener noreferrer', text: title })
        : title;
      return [i ? '; ' : '', label, ` (${publisher}${version ? `, ${version}` : ''})`];
    }));
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

/** Namespaced, versioned localStorage. Progress never leaves the device. */
const NS = 'examlet:v1:';
export const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(NS + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem(NS + key, JSON.stringify(value)); return true; }
    catch { return false; }
  },
  remove(key) {
    try { localStorage.removeItem(NS + key); } catch { /* ignore */ }
  },
};

const jsonCache = new Map();
/** Fetch static JSON once per page (the browser HTTP cache handles repeat visits). */
export function getData(name) {
  if (!jsonCache.has(name)) {
    const v = document.querySelector('meta[name="data-version"]')?.content || '';
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    jsonCache.set(name, fetch(`/data/${name}.json?v=${v}`, { signal: ctrl.signal }).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${name}`);
      return r.json();
    }).catch((err) => {
      jsonCache.delete(name);
      throw err;
    }).finally(() => clearTimeout(timer)));
  }
  return jsonCache.get(name);
}

/**
 * Send one anonymous record to the Google Form (no server of our own).
 * fields: {kind, exam, sitting, a, b, c, d, e, note}. Returns {ok, queued}.
 * With no form configured, records are kept on this device only.
 */
/** Send one event to the API. Returns { ok, error?, rejected? }. Only explicit pre-write failures are retryable. Never throws. */
export async function submit(record) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch('/api/e', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(record), signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { rejected: data?.ok === false && ([400, 401, 403, 422, 429].includes(res.status) ||
      (res.status === 503 && ['paused', 'budget'].includes(data.error?.code))), ok: res.ok && data.ok === true, error: data.error?.message || '' };
  } catch {
    return { ok: false, error: '' };
  } finally {
    clearTimeout(t);
  }
}

/** Public aggregate counts from /api/stats (edge-cached for 5 minutes). One fetch per page. */
let statsPromise = null;
export function getStats() {
  if (!statsPromise) {
    statsPromise = fetch('/api/stats?policy=2')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => (data && data.ok ? statsView(data.rows) : null))
      .catch(() => null);
  }
  return statsPromise;
}

export function statsView(rows) {
  return {
    rows,
    get: (metric, k1 = '', k2 = '') => rows.find((r) => r.metric === metric && r.k1 === k1 && r.k2 === k2)?.n ?? 0,
    all: (metric) => rows.filter((r) => r.metric === metric),
  };
}

export function setStatus(node, message, kind = '') {
  node.textContent = message;
  node.className = `status${kind ? ` status-${kind}` : ''}`;
}

export const fmtTime = (s) => {
  const sec = Math.max(0, Math.round(s));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const r = sec % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
};

export const daysUntil = (iso, now = Date.now()) => Math.ceil((Date.parse(iso) - now) / 86400000);

export const shuffle = (arr, rand = Math.random) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function setWidth(node, pct) {
  node.style.setProperty('width', `${Math.max(0, Math.min(100, pct))}%`);
}

/** Accuracy band used for outcome calibration (computed on device). */
export function practiceBand(correct, answered) {
  if (answered < 30) return 'insufficient';
  const pct = (100 * correct) / answered;
  if (pct < 50) return '<50';
  if (pct < 60) return '50-59';
  if (pct < 70) return '60-69';
  if (pct < 80) return '70-79';
  return '80+';
}

export function lifetimeStats(activeIds = null) {
  const h = store.get('akt-history', {});
  let answered = 0;
  let correct = 0;
  for (const [id, rec] of Object.entries(h)) {
    if (activeIds && !activeIds.has(id)) continue;
    answered += rec.seen || 0;
    correct += rec.right || 0;
  }
  return { answered, correct };
}

/** Build a modal dialog with a heading and a close button. */
export function dialog(title, ...body) {
  const close = el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Close' });
  const d = el('dialog', { 'aria-label': title },
    el('div', { class: 'dialog-head' }, el('h2', { text: title }), close),
    el('div', { class: 'dialog-body' }, ...body));
  close.addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

/**
 * Readiness score (0-100) from all answers on this device: accuracy weighted by
 * how much of the curriculum has been covered. Calibrated against real results
 * after each sitting (see /calibration). Returns null until 15 answers.
 */
export function readinessScore(bank) {
  const h = store.get('akt-history', {});
  const unitOf = Object.fromEntries(bank.items.map((i) => [i.id, i.unit_id]));
  const allUnits = new Set(bank.items.map((i) => i.unit_id)).size;
  const units = new Set();
  let seen = 0;
  let right = 0;
  for (const [id, rec] of Object.entries(h)) {
    if (!unitOf[id]) continue; // attempts on questions no longer in the bank don't count
    seen += rec.seen || 0;
    right += rec.right || 0;
    units.add(unitOf[id]);
  }
  if (seen < 15) return null;
  return Math.round(100 * (right / seen) * (0.6 + 0.4 * (units.size / allUnits)));
}

export function readinessBand(score) {
  if (score === null || score === undefined) return 'insufficient';
  if (score < 40) return '0-39';
  if (score < 50) return '40-49';
  if (score < 60) return '50-59';
  if (score < 70) return '60-69';
  if (score < 80) return '70-79';
  return '80-100';
}

/**
 * Freeze each sitting's readiness on device: the snapshot keeps updating until the
 * exam day, then stops changing, so results-day reports use the pre-exam score.
 */
export function snapshotReadiness(bank, site, now = Date.now()) {
  const exam = site.exams.find((e) => e.id === 'racgp-akt');
  const today = editorialDate(now);
  for (const s of exam?.sittings ?? []) {
    if (!currentSitting(s, today)) continue;
    if (now < Date.parse(`${s.date}T09:00:00+11:00`)) {
      const score = readinessScore(bank);
      store.set(`readiness-snapshot:${exam.id}:${s.id}`, { score, band: readinessBand(score), at: new Date(now).toISOString(), model: 'r1' });
    }
  }
}

export function getSnapshot(examId, sitting) {
  return store.get(`readiness-snapshot:${examId}:${sitting}`, null);
}

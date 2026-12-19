// KFP practice: select-n key feature cases with instant feedback after each case.
// Progress stays on this device (localStorage), like the AKT.
import { citation, optionNotes, reportDialog } from './item.js';
import { getAuth, renderAuthGate } from './auth.js';
import { $, el, clear, append, store, getData, shuffle, setWidth } from './core.js';

export const SET_SIZE = 8;
const WORDS = { 1: 'one', 2: 'two', 3: 'three', 4: 'four' };
const SESSION = 'session:kfp';
const HISTORY = 'kfp-history';

/** Select-n score: correct picks / select_count, and 0 if more were picked than asked. */
export function scoreKfp(item, picks) {
  const chosen = new Set(picks || []);
  if (chosen.size > item.select_count) return 0;
  let right = 0;
  for (const k of chosen) if (item.answer.includes(k)) right += 1;
  return right / item.select_count;
}

/** Pick n cases: ones not yet tried first, then the lowest last scores. */
export function pickKfp(items, n, history = {}) {
  const rank = (it) => (history[it.id] ? history[it.id].last : -1);
  return shuffle(items.slice()).sort((a, b) => rank(a) - rank(b)).slice(0, n);
}

const pct = (x) => `${Math.round(100 * x)}%`;
const marks = (item, picks) => Math.round(scoreKfp(item, picks) * item.select_count);
const pillClass = (m, n) => (m === n ? 'pill-good' : m > 0 ? 'pill-warn' : 'pill-bad');

class KfpSession {
  constructor(root, bank) {
    this.root = root;
    this.bank = bank;
    this.byId = Object.fromEntries(bank.items.map((it) => [it.id, it]));
    this.state = null;
    this.storageFailed = false;
  }

  refreshHub() {
    document.removeEventListener('keydown', this.onKey);
    renderHub(this.root, this.bank);
    this.root.prepend(el('p', { class: 'status', role: 'status',
      text: 'Your practice set changed in another tab. The latest progress is shown below.' }));
  }

  superseded(active = store.get(SESSION, null)) {
    return active && active.started !== this.state.started &&
      JSON.stringify(active) !== this.unreplacedSession;
  }

  async start(resume, n = SET_SIZE, expected = this.state?.started) {
    if (this.saving) return;
    this.storageFailed = false;
    const saved = store.get(SESSION, null);
    if ((saved && saved.started !== expected && JSON.stringify(saved) !== this.unreplacedSession) ||
        (resume && (!saved || saved.finished))) return this.refreshHub();
    this.unreplacedSession = undefined;
    if (resume) {
      this.state = saved;
      this.state.recorded = this.state.recorded || {};
      await this.flushAnswers();
      if (this.superseded()) return this.refreshHub();
      if (this.state.finished) return this.renderResults();
    } else {
      const ids = pickKfp(this.bank.items, Math.min(n, this.bank.items.length), store.get(HISTORY, {})).map((i) => i.id);
      this.state = { ids, i: 0, picks: {}, checked: {}, recorded: {}, finished: false, started: Date.now() };
    }
    this.save({ replace: !resume });
    document.addEventListener('keydown', this.onKey);
    this.render();
    this.focusStem();
  }

  save({ replace = false } = {}) {
    const latest = store.get(SESSION, null);
    if (!replace && this.superseded(latest)) return;
    if (latest && this.state && latest.started === this.state.started && Array.isArray(latest.ids) && latest.ids.join() === this.state.ids.join()) {
      const picks = {};
      const checked = {};
      const recorded = {};
      for (const id of this.state.ids) {
        const latestChecked = !!(latest.checked && latest.checked[id]);
        const localChecked = !!(this.state.checked && this.state.checked[id]);
        if (latestChecked) {
          checked[id] = true;
          recorded[id] = !!(latest.recorded && latest.recorded[id]) || !!(this.state.recorded && this.state.recorded[id]);
          picks[id] = (latest.picks && latest.picks[id]) || (this.state.picks && this.state.picks[id]) || [];
        } else if (localChecked) {
          checked[id] = true;
          recorded[id] = !!(this.state.recorded && this.state.recorded[id]);
          picks[id] = (this.state.picks && this.state.picks[id]) || [];
        } else if (this.state.picks && this.state.picks[id]) {
          picks[id] = this.state.picks[id];
        } else if (latest.picks && latest.picks[id]) {
          picks[id] = latest.picks[id];
        }
      }
      this.state.picks = picks;
      this.state.checked = checked;
      this.state.recorded = recorded;
      if (latest.finished) this.state.finished = true;
    }
    this.storageFailed = !store.set(SESSION, this.state);
    if (!this.storageFailed) this.unreplacedSession = undefined;
    // A failed replacement leaves the previous session readable. Only retry
    // over that exact snapshot. A change from another tab takes precedence.
    else if (replace && latest) this.unreplacedSession = JSON.stringify(latest);
  }
  current() { return this.byId[this.state.ids[this.state.i]]; }
  focusStem() { $('[data-stem]', this.root)?.focus(); }

  onKey = (e) => {
    if (this.saving || !this.state || this.state.finished || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, dialog')) return;
    const item = this.current();
    const k = e.key.toUpperCase();
    if (item.options.some((o) => o.key === k)) this.toggle(k);
    else if (e.key === 'ArrowRight' && this.state.checked[item.id]) this.go(this.state.i + 1);
    else if (e.key === 'ArrowLeft') this.go(this.state.i - 1);
  };

  toggle(key) {
    if (this.saving) return;
    const item = this.current();
    if (this.state.checked[item.id]) return;
    const picks = this.state.picks[item.id] || [];
    if (picks.includes(key)) this.state.picks[item.id] = picks.filter((k) => k !== key);
    else if (picks.length < item.select_count) this.state.picks[item.id] = [...picks, key];
    else { this.render(`You have chosen ${WORDS[item.select_count]}. Unselect one to change your answer.`); return; }
    this.save();
    this.render();
    $(`[data-key="${key}"]`, this.root)?.focus();
  }

  pending() {
    return this.state.ids.filter(id => this.state.checked[id] && !this.state.recorded[id]);
  }

  async flushAnswers() {
    if (!this.pending().length) return;
    this.saving = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      const write = () => {
        const s = this.state;
        // Never replay a stale tab over a newer set. Re-read checked picks under the lock.
        const active = store.get(SESSION, null);
        if (this.superseded(active)) return;
        this.save();
        const ids = this.pending();
        if (!ids.length) return;
        const history = store.get(HISTORY, {});
        let changed = false;
        for (const id of ids) {
          const previous = history[id] || { seen: 0, best: 0 };
          // The receipt and score share one write, even if the later session save fails.
          if (previous.lastAttempt === s.started) continue;
          const score = scoreKfp(this.byId[id], s.picks[id] || []);
          history[id] = { ...previous, seen: previous.seen + 1, last: score,
            best: Math.max(previous.best || 0, score), at: Date.now(), lastAttempt: s.started };
          changed = true;
        }
        if (changed && !store.set(HISTORY, history)) return;
        for (const id of ids) s.recorded[id] = true;
        this.save();
      };
      // Older browsers retain single-tab saves, without cross-tab serialization.
      if (navigator.locks?.request) await navigator.locks.request('examlet:history', { signal: controller.signal }, write);
      else write();
    } catch {
      // A blocked or unavailable lock leaves the checked answers pending.
    } finally {
      clearTimeout(timer);
      this.saving = false;
    }
  }

  async check() {
    if (this.saving) return;
    this.save();
    const item = this.current();
    const picks = this.state.picks[item.id] || [];
    if (!picks.length || this.state.checked[item.id]) { this.render(); return; }
    this.state.checked[item.id] = true;
    this.state.recorded = this.state.recorded || {};
    this.save();
    await this.flushAnswers();
    if (this.superseded()) return this.refreshHub();
    this.render();
    $('[data-explain]', this.root)?.focus();
  }

  go(i) {
    if (this.saving) return;
    if (i < 0 || i >= this.state.ids.length) return;
    this.state.i = i;
    this.save();
    this.render();
    this.focusStem();
  }

  async finish() {
    if (this.saving) return;
    this.save();
    await this.flushAnswers();
    if (this.superseded()) return this.refreshHub();
    if (this.pending().length) {
      document.removeEventListener('keydown', this.onKey);
      this.renderResults();
      return;
    }
    if (this.state.finished) {
      document.removeEventListener('keydown', this.onKey);
      this.renderResults();
      return;
    }
    this.state.finished = true;
    this.save();
    document.removeEventListener('keydown', this.onKey);
    if (store.get('kfp-sets-completed-at', null) !== this.state.started) {
      store.set('kfp-sets-completed', store.get('kfp-sets-completed', 0) + 1);
      store.set('kfp-sets-completed-at', this.state.started);
    }
    this.renderResults();
  }

  renderQuestion(note) {
    const item = this.current();
    const s = this.state;
    const n = item.select_count;
    const picks = s.picks[item.id] || [];
    const checked = !!s.checked[item.id];
    const opts = el('ol', { class: 'options', 'aria-label': 'Options' }, item.options.map((o) => {
      const chosen = picks.includes(o.key);
      const right = item.answer.includes(o.key);
      const cls = ['option'];
      if (checked && chosen) cls.push(right ? 'is-correct' : 'is-wrong');
      if (checked && !chosen && right) cls.push('is-missed');
      const tag = checked && (chosen || right)
        ? el('span', { class: 'sr-only', text: chosen ? (right ? ' (your choice, correct)' : ' (your choice, incorrect)') : ' (correct, not chosen)' })
        : null;
      return el('li', {}, el('button', {
        class: cls.join(' '), type: 'button', 'aria-pressed': String(chosen), 'data-key': o.key,
        disabled: checked || false, onclick: () => this.toggle(o.key),
      }, el('span', { class: 'key', 'aria-hidden': 'true', text: o.key }), el('span', { text: o.text }), tag));
    }));
    const q = el('section', { class: 'question', 'aria-labelledby': 'q-title' },
      el('h2', { class: 'sr-only', id: 'q-title', text: `Case ${s.i + 1} of ${s.ids.length}` }),
      el('p', { class: 'stem', tabindex: '-1', 'data-stem': '', text: item.stem }),
      el('p', { class: 'lead', text: item.lead_in }),
      checked ? null : el('p', { class: 'muted small', 'aria-live': 'polite', text: note || `Select up to ${WORDS[n]}. ${picks.length} of ${n} selected. Keys A to ${item.options[item.options.length - 1].key} work too.` }),
      opts);
    if (checked) {
      const m = marks(item, picks);
      q.append(el('div', { class: 'explain', tabindex: '-1', 'data-explain': '' },
        el('p', {}, el('span', { class: `pill ${pillClass(m, n)}`, text: `${m} of ${n} correct` }), ' ',
          el('span', { class: 'muted', text: `${item.unit} · ${item.topic}` })),
        el('p', {}, el('strong', { text: 'Answer: ' }), item.answer.join(', ')),
        el('p', { text: item.explanation }),
        optionNotes(item),
        citation(item, () => reportDialog(item))));
    }
    return q;
  }

  render(note) {
    const s = this.state;
    const root = clear(this.root);
    const item = this.current();
    const checked = !!s.checked[item.id];
    const done = s.ids.filter((id) => s.checked[id]).length;
    const bar = el('span');
    setWidth(bar, (100 * done) / s.ids.length);
    const last = s.i === s.ids.length - 1;
    const primary = checked
      ? el('button', { class: 'btn', type: 'button', text: last ? 'See results' : 'Next case', onclick: () => (last ? this.finish() : this.go(s.i + 1)) })
      : el('button', { class: 'btn', type: 'button', text: 'Check answer', disabled: !(s.picks[item.id] || []).length, onclick: () => this.check() });
    append(root,
      el('div', { class: 'app-bar' },
        el('div', {}, el('p', { class: 'phase', text: 'KFP practice' }),
          el('p', { class: 'muted', text: `Case ${s.i + 1} of ${s.ids.length}` }))),
      this.storageFailed ? el('p', { class: 'status status-bad', role: 'status', text: 'Progress cannot be saved on this device. You can keep practising, but a reload may lose this set.' }) : null,
      this.pending().length ? el('p', { class: 'status status-bad', role: 'status', text: 'History not saved yet. We will retry when you resume or finish.' }) : null,
      el('div', { class: 'progress', 'aria-hidden': 'true' }, bar),
      this.renderQuestion(note),
      el('div', { class: 'toolbar' },
        el('button', { class: 'btn btn-ghost', type: 'button', text: 'Previous', disabled: s.i === 0, onclick: () => this.go(s.i - 1) }),
        primary));
  }

  renderResults() {
    const s = this.state;
    const root = clear(this.root);
    let got = 0;
    let total = 0;
    let full = 0;
    for (const id of s.ids) {
      const it = this.byId[id];
      const m = marks(it, s.picks[id]);
      got += m;
      total += it.select_count;
      if (m === it.select_count) full += 1;
    }
    root.append(el('h2', { tabindex: '-1', text: 'KFP practice: results' }),
      el('div', { class: 'grid' },
        el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Score' }), el('p', { class: 'score-ring', text: pct(total ? got / total : 0) }),
          el('p', { class: 'muted', text: `${got} of ${total} marks · ${full} of ${s.ids.length} cases fully correct` }))));
    const review = el('section', { class: 'section' }, el('h3', { text: 'Review' }));
    s.ids.forEach((id, n) => {
      const it = this.byId[id];
      const picks = s.picks[id] || [];
      const m = marks(it, picks);
      review.append(el('details', { class: 'card' },
        el('summary', {}, `${n + 1}. `, el('span', { class: `pill ${pillClass(m, it.select_count)}`, text: `${m} of ${it.select_count}` }), ` ${it.topic}`),
        el('p', { text: it.stem }), el('p', { class: 'lead', text: it.lead_in }),
        el('ul', {}, it.options.map((o) => el('li', {
          text: `${o.key}. ${o.text}${it.answer.includes(o.key) ? '  (answer)' : ''}${picks.includes(o.key) && !it.answer.includes(o.key) ? '  (your choice)' : ''}`,
        }))),
        el('p', { text: it.explanation }), citation(it, () => reportDialog(it))));
    });
    const pending = this.pending().length > 0;
    if (pending) root.append(el('p', { class: 'status status-bad', role: 'status', text: 'Some answers are not saved to history. Starting another set may lose these answers.' }));
    root.append(review, el('div', { class: 'row' },
      pending ? el('button', { class: 'btn', type: 'button', text: 'Retry saving', onclick: () => this.finish() }) : null,
      el('button', { class: pending ? 'btn btn-ghost' : 'btn', type: 'button',
        text: pending ? 'Start another set without saving' : 'Another set', onclick: () => this.start(false) }),
      el('a', { class: 'btn btn-ghost', href: '/akt', text: 'Back to AKT' })));
    const h = $('h2', root);
    h.focus();
  }
}

function renderHub(root, bank) {
  const h = store.get(HISTORY, {});
  const tried = bank.items.filter((it) => h[it.id]);
  const avg = tried.length ? tried.reduce((t, it) => t + h[it.id].last, 0) / tried.length : 0;
  const session = new KfpSession(root, bank);
  let saved = store.get(SESSION, null);
  const ids = new Set(bank.items.map((i) => i.id));
  if (saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length) {
    const kept = saved.ids.filter((id) => ids.has(id));
    if (!kept.length) {
      store.remove(SESSION);
      saved = null;
    } else if (kept.length !== saved.ids.length) {
      const keep = (obj) => Object.fromEntries(kept.filter((id) => obj && obj[id] !== undefined).map((id) => [id, obj[id]]));
      saved = { ...saved, ids: kept, i: Math.min(saved.i || 0, kept.length - 1), picks: keep(saved.picks), checked: keep(saved.checked), recorded: keep(saved.recorded) };
      store.set(SESSION, saved);
    }
  }
  const canResume = saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length && saved.ids.every((id) => ids.has(id));
  if (saved && !saved.finished && !canResume) store.remove(SESSION);
  const setN = Math.min(SET_SIZE, bank.items.length);
  const startCard = canResume
    ? el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Unfinished set' }),
      el('p', { class: 'stat', text: `${saved.ids.filter((id) => saved.checked?.[id]).length} of ${saved.ids.length}` }),
      el('p', { class: 'muted', text: 'cases checked so far' }),
      el('div', { class: 'row' },
        el('button', { class: 'btn btn-sm', type: 'button', text: 'Resume', onclick: () => session.start(true, SET_SIZE, saved.started) }),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Start again', onclick: () => session.start(false, SET_SIZE, saved.started) })))
    : el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Practice set' }),
      el('p', { class: 'stat', text: `${setN} cases` }),
      el('p', { class: 'muted', text: 'New cases first, then the ones you scored lowest on.' }),
      el('div', { class: 'row' },
        el('button', { class: 'btn btn-sm', type: 'button', text: `Start ${setN} cases`, onclick: () => session.start(false, setN, saved?.started) }),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: `All ${bank.items.length}`, onclick: () => session.start(false, bank.items.length, saved?.started) })));
  clear(root).append(el('div', { class: 'grid' },
    el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Cases tried on this device' }),
      el('p', { class: 'stat', text: `${tried.length} of ${bank.items.length}` }),
      el('p', { class: 'muted', text: tried.length ? `Average score ${pct(avg)} on your latest attempts` : 'Your scores stay on this device.' })),
    startCard));
}

async function mount(root) {
  try {
    const auth = await getAuth();
    if (auth.error || (auth.enabled && !auth.user)) {
      renderAuthGate(root, {
        title: auth.error ? 'Could not check sign-in' : 'Sign in with Google to practise',
        description: auth.error
          ? 'Sign-in could not be checked just now. Full practice stays closed until the check succeeds. You can still try five questions on the home page.'
          : 'You can try five questions free on the home page. Sign in with your Google account to unlock full AKT practice, KFP cases, timed simulations and your daily plan. Free during alpha.',
        next: '/kfp',
      });
      return;
    }
    const bank = await getData('kfp-items');
    renderHub(root, bank);
  } catch {
    clear(root).append(
      el('p', { class: 'status status-bad', role: 'status', text: 'Could not load cases.' }),
      el('button', { class: 'btn', type: 'button', text: 'Try again', onclick: () => { clear(root).append(el('p', { class: 'muted', text: 'Loading cases…' })); mount(root); } }),
    );
  }
}

const root = typeof document !== 'undefined' ? document.querySelector('[data-kfp]') : null;
if (root) mount(root);

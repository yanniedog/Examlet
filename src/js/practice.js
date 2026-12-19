import { nextSitting, nextCalendarDelay } from './calendar.js';
import { evidence } from './readiness.js';
import { claimSitting } from './shadow-claim.js';
import { dueDay, withHistoryLock, day, daysLeft, reviewState, finalReview } from './spacing.js';
import { studyPlan, checklist, confidencePicker } from './study-plan.js';
// AKT practice engine: taste (home), readiness check, tutor, exam simulation,
// daily spaced repetition and the Shadow Sitting. Everything runs on device.
import { selectBank } from './shadow-pool.js';
import { citation, reportDialog } from './item.js';
import { getAuth, renderAuthGate, googleButton } from './auth.js';
import { $, el, clear, store, getData, submit, setStatus, fmtTime, shuffle, setWidth, lifetimeStats, practiceBand, dialog, readinessBand, readinessScore, snapshotReadiness } from './core.js';

const DAY = 86400000;

const today = day;

const MODES = {
  taste: { title: 'Try five questions', n: 5, feedback: 'instant', timing: 'untimed' },
  check: { title: 'Readiness check', n: 15, feedback: 'end', timing: 'exam' },
  tutor: { title: 'Revision', n: 20, feedback: 'instant', timing: 'untimed' },
  daily: { title: "Today's plan", n: 20, feedback: 'instant', timing: 'untimed' },
  exam: { title: 'Exam simulation', n: 50, feedback: 'end', timing: 'exam' },
  shadow: { title: 'Shadow Sitting', n: 50, feedback: 'end', timing: 'exam' },
};

function optionNote(item, key) {
  const text = item.option_notes?.[key];
  return text ? el('p', { class: 'option-note small', text }) : null;
}

function getHistory() { return store.get('akt-history', {}); }
function record(id, right, examDate, confidence, attempt) {
  const h = getHistory();
  const r = h[id] || { seen: 0, right: 0, box: 0, due: today() };
  if (attempt != null && r.lastAttempt === attempt) return true;
  r.lastAttempt = attempt;
  r.seen += 1;
  if (right) r.right += 1;
  Object.assign(r, reviewState(r.box, right, confidence, daysLeft(examDate)));
  r.last = Date.now();
  h[id] = r;
  return store.set('akt-history', h);
}

/** Pick n items: stratified across units, favouring weak units and due reviews. */
export function pickItems(items, mode, n, unit, examDate) {
  let pool = unit ? items.filter((i) => i.unit_id === unit) : items.slice();
  const h = getHistory();
  if (mode === 'daily') {
    const due = pool.filter((i) => h[i.id] && dueDay(h[i.id], examDate) <= today());
    const fresh = shuffle(pool.filter((i) => !h[i.id]));
    return shuffle(due).slice(0, n).concat(fresh).slice(0, n);
  }
  if (mode === 'tutor') {
    const unitAcc = {};
    for (const i of pool) {
      const r = h[i.id];
      const a = unitAcc[i.unit_id] || (unitAcc[i.unit_id] = { s: 0, r: 0 });
      if (r) { a.s += r.seen; a.r += r.right; }
    }
    const weight = (i) => {
      const a = unitAcc[i.unit_id];
      const acc = a.s ? a.r / a.s : 0.5;
      const seen = h[i.id] ? 1 : 0;
      return (1 - acc) + (seen ? 0 : 0.5) + Math.random() * 0.5;
    };
    return pool.sort((a, b) => weight(b) - weight(a)).slice(0, n);
  }
  // Stratified round-robin across units for checks, exams and the Shadow Sitting.
  const byUnit = new Map();
  for (const i of shuffle(pool)) {
    if (!byUnit.has(i.unit_id)) byUnit.set(i.unit_id, []);
    byUnit.get(i.unit_id).push(i);
  }
  const lanes = shuffle(Array.from(byUnit.values()));
  const out = [];
  while (out.length < n && lanes.some((l) => l.length)) {
    for (const l of lanes) if (l.length && out.length < n) out.push(l.shift());
  }
  return shuffle(out);
}

async function labDialog() {
  const labs = await getData('lab-values');
  dialog('Lab values', el('p', { class: 'muted', text: labs.note }),
    labs.groups.map((g) => el('table', { class: 'table' },
      el('caption', { class: 'sr-only', text: g.label }),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: g.label }), el('th', { scope: 'col', text: 'Reference' }))),
      el('tbody', {}, g.rows.map(([k, v]) => el('tr', {}, el('td', { text: k }), el('td', { text: v })))))));
}

function pmfCard(root) {
  const done = store.get('sessions-completed', 0);
  const first = store.get('first-use', Date.now());
  const days = (Date.now() - first) / DAY;
  if (done < 2 || days < 21 || store.get('pmf-answered', false)) return null;
  const status = el('p', { class: 'status', role: 'status' });
  const opts = [['very', 'Very disappointed'], ['somewhat', 'Somewhat disappointed'], ['not', 'Not disappointed'], ['na', "I don't use it any more"]];
  const card = el('div', { class: 'card' },
    el('h3', { text: 'One quick question' }),
    el('p', { text: 'How would you feel if you could no longer use Examlet?' }),
    el('div', { class: 'row' }, opts.map(([v, label]) => el('button', {
      class: 'btn btn-ghost btn-sm', type: 'button', text: label,
      onclick: async (e) => {
        if (store.get('pmf-answered', false)) return;
        store.set('pmf-answered', true);
        // One answer per person: the choices go away as soon as one is picked.
        e.currentTarget.closest('.row').remove();
        const res = await submit({ kind: 'pmf', answer: v });
        setStatus(status, res.ok ? 'Thank you. That helps us decide what to build.' : 'Thanks. We could not send that, but there is no need to answer again.', res.ok ? 'good' : '');
      },
    }))), status);
  root.append(card);
  return card;
}

class Session {
  constructor(root, cfg, bank) {
    this.root = root;
    this.cfg = cfg;
    this.bank = bank;
    this.key = cfg.preview ? `session:shadow-preview:${cfg.shadowId}` : `session:${cfg.mode}`;
    this.state = null;
    this.tick = null;
  }

  start(resume) {
    this.byId = Object.fromEntries(this.cfg.selection.items.map((it) => [it.id, it]));
    const saved = store.get(this.key, null);
    if (resume && saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length && saved.ids.every((id) => this.byId[id])) {
      this.state = saved;
      if (this.cfg.feedback === 'instant') {
        const item = this.current();
        if (saved.revealed?.[item.id] && saved.answers[item.id] && getHistory()[item.id]?.last < saved.started) {
          this.lastWrite = this.track(item, saved.answers[item.id]);
        } else if (saved.revealed?.[item.id] && saved.answers[item.id] && !getHistory()[item.id]) {
          this.lastWrite = this.track(item, saved.answers[item.id]);
        }
      }
    } else {
      const picked = pickItems(this.cfg.selection.items, this.cfg.mode, this.cfg.n, this.cfg.unit, this.cfg.examDate);
      const per = this.cfg.timing === 'exam' ? this.cfg.secondsPerItem : this.cfg.timing === 'extended' ? this.cfg.secondsPerItem * 1.5 : 0;
      this.state = {
        ids: picked.map((i) => i.id), i: 0, answers: {}, flags: {}, revealed: {},
        limit: per ? Math.round(per * picked.length) : 0, elapsed: 0, started: Date.now(), finished: false,
      };
    }
    this.save();
    if (this.state.limit) this.startClock();
    this.render();
    document.addEventListener('keydown', this.onKey);
  }

  save() { store.set(this.key, this.state); }

  startClock() {
    clearInterval(this.tick);
    let last = Date.now();
    this.tick = setInterval(() => {
      const now = Date.now();
      this.state.elapsed += (now - last) / 1000;
      last = now;
      this.updateTimer();
      if (this.state.elapsed >= this.state.limit) this.finish();
      else if (Math.floor(this.state.elapsed) % 5 === 0) this.save();
    }, 1000);
  }

  updateTimer() {
    const t = $('[data-timer]', this.root);
    if (!t || !this.state.limit) return;
    const left = this.state.limit - this.state.elapsed;
    t.textContent = fmtTime(left);
    t.classList.toggle('timer-low', left < 300);
  }

  onKey = (e) => {
    if (this.state.finished || e.target.closest('input, textarea, select, dialog')) return;
    const item = this.current();
    const k = e.key.toUpperCase();
    if (item.options.some((o) => o.key === k) && !e.metaKey && !e.ctrlKey) this.choose(k);
    else if (e.key === 'ArrowRight') this.go(this.state.i + 1);
    else if (e.key === 'ArrowLeft') this.go(this.state.i - 1);
  };

  current() { return this.byId[this.state.ids[this.state.i]]; }

  async track(item, key) {
    const confidence = this.state.confidence?.[item.id];
    const attempt = this.key + this.state.started;
    try {
      await withHistoryLock(() => {
        if (!record(item.id, key === item.answer[0], this.cfg.examDate, confidence, attempt)) this.historyFailed = true;
      });
    } catch { this.historyFailed = true; }
  }

  async choose(key) {
    if (this.state.finished) return;
    const item = this.current();
    if (this.cfg.feedback === 'instant' && this.state.revealed[item.id]) return;
    this.state.answers[item.id] = key;
    if (this.cfg.feedback === 'instant') {
      this.state.revealed[item.id] = true;
      // Persist the selected answer before history so a restart cannot substitute another answer.
      this.save();
      const write = this.track(item, key);
      this.lastWrite = write;
      await write;
      if (this.state.finished) return;
    }
    this.save();
    this.render();
  }

  go(i) {
    if (i < 0 || i >= this.state.ids.length) return;
    this.state.i = i;
    this.save();
    this.render();
    $('[data-stem]', this.root)?.focus();
  }

  confirmFinish() {
    const unanswered = this.state.ids.filter((id) => !this.state.answers[id]).length;
    const flagged = Object.values(this.state.flags).filter(Boolean).length;
    const d = dialog('Submit your answers?',
      el('p', { text: `${unanswered} unanswered, ${flagged} flagged. You cannot change answers after submitting.` }),
      el('div', { class: 'row' },
        el('button', { class: 'btn', type: 'button', text: 'Submit now', onclick: () => { d.close(); this.finish(); } }),
        el('button', { class: 'btn btn-ghost', type: 'button', text: 'Keep going', onclick: () => d.close() })));
  }

  async finish() {
    if (this.state.finished) return;
    clearInterval(this.tick);
    this.state.finished = true;
    this.save();
    if (this.cfg.feedback === 'end') {
      await withHistoryLock(() => {
        for (const id of this.state.ids) {
          const a = this.state.answers[id];
          if (a && !record(id, a === this.byId[id].answer[0], this.cfg.examDate, null, this.key + this.state.started)) this.historyFailed = true;
        }
      });
    }
    store.set('sessions-completed', store.get('sessions-completed', 0) + 1);
    Promise.resolve(this.lastWrite).then(() => Promise.all([getData('akt-items'), getData('site')])).then(([b, st]) => snapshotReadiness(selectBank(b, st.shadow, false), st)).catch(() => {});
    this.save();
    document.removeEventListener('keydown', this.onKey);
    this.renderResults();
  }

  renderQuestion() {
    const item = this.current();
    const s = this.state;
    const chosen = s.answers[item.id];
    const revealed = this.cfg.feedback === 'instant' && s.revealed[item.id];
    const opts = el('ol', { class: 'options', 'aria-label': 'Options' }, item.options.map((o) => {
      const cls = ['option'];
      if (revealed && o.key === item.answer[0]) cls.push('is-correct');
      if (revealed && o.key === chosen && chosen !== item.answer[0]) cls.push('is-wrong');
      return el('li', {}, el('button', {
        class: cls.join(' '), type: 'button', 'aria-pressed': String(chosen === o.key),
        disabled: revealed || false, onclick: () => this.choose(o.key),
      }, el('span', { class: 'key', 'aria-hidden': 'true', text: o.key }), el('span', { text: o.text })),
      revealed ? optionNote(item, o.key) : null);
    }));
    const q = el('section', { class: 'question', 'aria-labelledby': 'q-title' },
      el('h2', { class: 'sr-only', id: 'q-title', text: `Question ${s.i + 1} of ${s.ids.length}` }),
      el('p', { class: 'stem', tabindex: '-1', 'data-stem': '', text: item.stem }),
      el('p', { class: 'lead', text: item.lead_in }),
      !revealed && this.cfg.feedback === 'instant' && this.cfg.mode !== 'taste'
        ? confidencePicker(s, item.id, () => this.save()) : null,
      opts);
    if (revealed) {
      const right = chosen === item.answer[0];
      q.append(el('div', { class: 'explain', role: 'status' },
        el('p', {}, el('span', { class: `pill ${right ? 'pill-good' : 'pill-bad'}`, text: right ? 'Correct' : `Answer: ${item.answer[0]}` }), ' ',
          el('span', { class: 'muted', text: `${item.unit} · ${item.topic}` })),
        el('p', { text: item.explanation }),
        citation(item, () => reportDialog(item))));
    } else if (this.cfg.feedback === 'instant') {
      q.append(el('p', { class: 'muted small', text: this.cfg.mode === 'taste' ? `A–${item.options.at(-1).key}` : `Choose an option to see the answer and explanation. Keys A to ${item.options[item.options.length - 1].key} work too.` }));
    }
    return q;
  }

  render() {
    const s = this.state;
    const root = clear(this.root);
    const item = this.current();
    const timer = s.limit ? el('span', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining', 'data-timer': '' }) : null;
    const bar = el('span');
    setWidth(bar, (100 * Object.keys(s.answers).length) / s.ids.length);
    const flagBtn = el('button', {
      class: 'btn btn-ghost btn-sm', type: 'button', 'aria-pressed': String(!!s.flags[item.id]),
      text: s.flags[item.id] ? 'Flagged' : 'Flag', onclick: () => { s.flags[item.id] = !s.flags[item.id]; this.save(); this.render(); },
    });
    root.append(
      el('div', { class: 'app-bar' },
        el('div', {}, el('p', { class: 'phase', text: this.cfg.title }),
          el('p', { class: 'muted', text: this.cfg.mode === 'taste' ? `AKT ${s.i + 1}/${s.ids.length}` : `Question ${s.i + 1} of ${s.ids.length}` })),
        el('div', { class: 'row' }, timer,
          el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Lab values', onclick: labDialog }),
          this.cfg.feedback === 'end' ? flagBtn : null)),
      el('div', { class: 'progress', 'aria-hidden': 'true' }, bar),
      this.renderQuestion(),
      el('div', { class: 'toolbar' },
        el('button', { class: 'btn btn-ghost', type: 'button', text: 'Previous', disabled: s.i === 0, onclick: () => this.go(s.i - 1) }),
        s.i < s.ids.length - 1
          ? el('button', { class: 'btn', type: 'button', text: 'Next', onclick: () => this.go(s.i + 1) })
          : el('button', { class: 'btn', type: 'button', text: this.cfg.feedback === 'end' ? 'Review and submit' : 'Finish', onclick: () => (this.cfg.feedback === 'end' ? this.confirmFinish() : this.finish()) })),
    );
    if (this.cfg.feedback === 'end') {
      root.append(el('details', { class: 'card', open: s.ids.length <= 60 || false },
        el('summary', { text: 'All questions' }),
        el('ol', { class: 'palette', 'aria-label': 'Question navigator' }, s.ids.map((id, n) => el('li', {}, el('button', {
          type: 'button',
          class: [s.answers[id] ? 'is-answered' : '', s.flags[id] ? 'is-flagged' : ''].join(' ').trim(),
          'aria-current': String(n === s.i),
          'aria-label': `Question ${n + 1}${s.answers[id] ? ', answered' : ''}${s.flags[id] ? ', flagged' : ''}`,
          text: String(n + 1), onclick: () => this.go(n),
        }))))));
    }
    this.updateTimer();
    const url = new URL(location.href);
    if (this.cfg.mode !== 'taste') {
      url.searchParams.set('q', String(s.i + 1));
      window.history.replaceState(null, '', url);
    }
  }

  renderEvidence(card) {
    clear(card);
    if (this.historyFailed) card.append(el('p', { role: 'status', text: 'Some answers could not be saved. Readiness only includes saved answers.' }));
    const active = selectBank(this.bank, this.cfg.shadow, false);
    const score = readinessScore(active);
    const { first, attempts, covered, total, gaps } = evidence(active.items, getHistory());
    card.append(el('p', { class: 'muted', text: 'Readiness band' }),
      el('p', { class: 'stat', text: score === null ? 'Answer 15+' : readinessBand(score) }),
      el('p', { class: 'small', text: `${first} first attempts · ${covered} of ${total} units` }),
      el('p', { class: 'muted small', text: `Based on ${attempts} answers in the available practice bank on this device.` }));
    if (gaps.length) {
      card.append(el('strong', { text: 'Where to practise next' }), el('ul', {}, gaps.map(g =>
        el('li', {}, el('a', { href: '/practice?mode=tutor&unit=' + encodeURIComponent(g.id), text: g.name }),
          g.attempts ? ` · ${g.misses} missed` : ' · untried'))));
    }
  }

  async renderResults() {
    const s = this.state;
    const root = clear(this.root);
    let right = 0;
    const perUnit = {};
    for (const id of s.ids) {
      const it = this.byId[id];
      const u = perUnit[it.unit] || (perUnit[it.unit] = { n: 0, r: 0 });
      u.n += 1;
      if (s.answers[id] === it.answer[0]) { right += 1; u.r += 1; }
    }
    const pct = Math.round((100 * right) / s.ids.length);
    root.append(el('h2', { text: `${this.cfg.title}: results` }),
      el('div', { class: 'grid' },
        el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Score' }), el('p', { class: 'score-ring', text: `${pct}%` }),
          el('p', { class: 'muted', text: `${right} of ${s.ids.length} correct${s.limit ? ` in ${fmtTime(Math.min(s.elapsed, s.limit))}` : ''}` })),
        el('div', { class: 'card', 'data-readiness': '' })));
    const card = $('[data-readiness]', root);
    this.renderEvidence(card);
    if (this.lastWrite) this.lastWrite.then(() => {
      if (card.isConnected) this.renderEvidence(card);
    });

    if (this.cfg.mode === 'shadow' && !this.cfg.preview) {
      store.set(`shadow-result:${this.cfg.shadowId}`, { pct, at: new Date().toISOString() });
      // The timed sitting counts unanswered questions as misses, just like the score.
      const band = practiceBand(right, s.ids.length);
      if (band !== 'insufficient') {
        $('.score-ring', root).after(el('p', { class: 'muted', text: `Sitting band: ${band}%` }));
      }
      root.append(this.shadowPanel(pct));
    }

    const bars = el('div', { class: 'bars' });
    for (const [unit, u] of Object.entries(perUnit).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n)) {
      const b = el('span');
      setWidth(b, (100 * u.r) / u.n);
      bars.append(el('div', { class: 'bar-row' }, el('span', { text: unit }), el('div', { class: 'bar', 'aria-hidden': 'true' }, b), el('span', { text: `${u.r}/${u.n}` })));
    }
    root.append(el('section', { class: 'section' }, el('h3', { text: 'By curriculum area, weakest first' }), bars));

    const review = el('section', { class: 'section' }, el('h3', { text: 'Review' }));
    s.ids.forEach((id, n) => {
      const it = this.byId[id];
      const a = s.answers[id];
      const ok = a === it.answer[0];
      review.append(el('details', { class: 'card' },
        el('summary', {}, `${n + 1}. `, el('span', { class: `pill ${ok ? 'pill-good' : 'pill-bad'}`, text: ok ? 'Correct' : a ? 'Incorrect' : 'Unanswered' }), ` ${it.topic}`),
        el('p', { text: it.stem }), el('p', { class: 'lead', text: it.lead_in }),
        el('ul', {}, it.options.map((o) => el('li', {},
          `${o.key}. ${o.text}${o.key === it.answer[0] ? '  (answer)' : ''}${o.key === a && !ok ? '  (your choice)' : ''}`,
          optionNote(it, o.key)))),
        el('p', { text: it.explanation }), citation(it, () => reportDialog(it))));
    });
    root.append(review);
    const next = el('div', { class: 'row' });
    if (this.cfg.mode === 'taste') {
      const auth = await getAuth();
      if (auth.enabled && !auth.user) {
        next.append(
          googleButton('Sign in with Google to keep practising', '/akt'),
          el('a', { class: 'btn btn-ghost', href: '/akt', text: 'Back to AKT' }),
        );
      } else {
        next.append(
          el('a', { class: 'btn', href: '/practice?mode=tutor', text: 'Practise weak areas' }),
          el('a', { class: 'btn btn-ghost', href: '/akt', text: 'Back to AKT' }),
        );
      }
    } else {
      next.append(
        el('a', { class: 'btn', href: '/practice?mode=tutor', text: 'Practise weak areas' }),
        el('a', { class: 'btn btn-ghost', href: '/akt', text: 'Back to AKT' }),
      );
    }
    root.append(next, studyPlan(20, daysLeft(this.cfg.examDate)));
    pmfCard(root);
    root.querySelector('h2').setAttribute('tabindex', '-1');
    root.querySelector('h2').focus();
  }

  shadowPanel(pct) {
    const box = el('div', { class: 'card' }, el('h3', { text: 'Shadow Sitting' }));
    const status = el('p', { class: 'status', role: 'status' });
    box.append(status);
    // Render the local review immediately, even if the anonymous POST times out.
    // Keep concurrent same-origin tabs from both submitting an unfinished sitting.
    // Recheck the shared success flag and closing time after acquiring the lock.
    const send = () => this.sendShadowScore(pct, status);
    if (navigator.locks?.request) {
      setStatus(status, 'Submitting score…');
      navigator.locks.request('examlet:shadow:' + this.cfg.shadowId, send)
        .catch(() => setStatus(status, 'Could not submit your score. Your result remains on this device.', 'bad'));
    } else {
      send();
    }
    return box;
  }

  async sendShadowScore(pct, status) {
    const sittingOpen = !this.cfg.shadowCloses || Date.now() <= Date.parse(this.cfg.shadowCloses);
    let submitError = '';
    let submitted = store.get('shadow-submitted', null) === this.cfg.shadowId;
    if (store.get('shadow-claim', null) === this.cfg.shadowId) submitted = false;
    if (sittingOpen && !submitted) {
      setStatus(status, 'Submitting score…');
      const id = this.cfg.shadowId;
      const claim = await claimSitting(id).catch(() => 'unavailable');
      if (claim === 'sent') return setStatus(status, 'Score submitted anonymously.', 'good');
      if (claim === 'pending') return setStatus(status, 'A submission was started on this device. Delivery is unconfirmed.');
      if (claim || !store.set('shadow-claim', id) || !store.set('shadow-submitted', id)) {
        return setStatus(status, 'Could not submit your score. Storage is unavailable.', 'bad');
      }
      // Older tabs recognise this flag. A pending claim takes precedence over it here.
      const res = await submit({ kind: 'shadow', sitting: this.cfg.shadowId, pct: Math.round(pct) });
      submitted = res.ok;
      if (submitted) {
        await claimSitting(id, true).catch(() => {});
        store.remove('shadow-claim');
      }
      else {
        if (res.rejected) {
          store.remove('shadow-submitted');
          store.remove('shadow-claim');
          try { await claimSitting(id, 'release'); }
          catch {
            return setStatus(status, 'Score rejected. Could not clear the submission lock on this device.', 'bad');
          }
        }
        submitError = res.error || 'Could not submit your score. Delivery is unconfirmed.';
      }
    }
    if (submitError) setStatus(status, submitError, 'bad');
    else if (submitted) {
      setStatus(status, 'Score submitted anonymously.', 'good');
    } else setStatus(status, 'The sitting has closed. Your score stays on this device.');
  }
}

async function mount(root) {
  if (!store.get('first-use', null)) store.set('first-use', Date.now());
  const params = new URLSearchParams(location.search);
  const mode = root.dataset.mode || params.get('mode') || 'tutor';
  const isPreview = root.dataset.mode === 'taste' && root.hasAttribute('data-autostart');
  if (!isPreview) {
    const auth = await getAuth();
    if (auth.error || (auth.enabled && !auth.user)) {
      renderAuthGate(root, {
        title: auth.error ? 'Could not check sign-in' : (mode === 'shadow' ? 'Sign in with Google for the Shadow Sitting' : 'Sign in with Google to practise'),
        description: auth.error
          ? 'Sign-in could not be checked just now. Full practice stays closed until the check succeeds. You can still try five questions on the home page.'
          : (mode === 'shadow'
            ? 'Sign in with your Google account to sit the timed AKT Shadow Sitting. Your submitted score stays anonymous and is never linked to your email.'
            : 'You can try five questions free on the home page. Sign in with your Google account for full AKT practice, timed simulations and your daily plan. Free during alpha.'),
        next: `${location.pathname}${location.search}`,
      });
      return;
    }
  }
  const base = MODES[isPreview ? 'taste' : mode] || MODES.tutor;
  const [bank, site] = await Promise.all([getData('akt-items'), getData('site')]);
  const exam = site.exams.find((e) => e.id === 'racgp-akt');
  const n = isPreview ? 5 : Math.min(Number(root.dataset.n || params.get('n') || base.n) || base.n, bank.items.length);
  const timing = params.get('timing') || base.timing;
  const cfg = {
    shadow: site.shadow,
    ...base, mode: isPreview ? 'taste' : mode, n, timing, unit: params.get('unit') || '',
    get examDate() { return nextSitting(exam)?.date; }, secondsPerItem: exam.seconds_per_item, shadowId: site.shadow.id, shadowCloses: site.shadow.closes,
  };
  if (mode === 'shadow') {
    const now = Date.now();
    const mine = store.get(`shadow-result:${site.shadow.id}`, null);
    if (now > Date.parse(site.shadow.closes) && mine && !params.has('preview')) {
      // Submissions are closed, but your own score stays readable.
      const session = new Session(root, cfg, bank);
      clear(root).append(el('h2', { tabindex: '-1', text: 'Your Shadow Sitting result' }),
        el('p', { class: 'score-ring', text: `${mine.pct}%` }), session.shadowPanel(mine.pct));
      return;
    }
    cfg.preview = params.has('preview');
    cfg.unit = '';
    cfg.timing = 'exam';
    if (cfg.preview) {
      cfg.title = 'Shadow preview';
    } else if (now < Date.parse(site.shadow.opens) || now > Date.parse(site.shadow.closes)) {
      const fmt = (iso) => new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' });
      const text = now > Date.parse(site.shadow.closes)
        ? `The Shadow Sitting closed on ${fmt(site.shadow.closes)}. You can still sit a timed simulation.`
        : `The Shadow Sitting is open from ${fmt(site.shadow.opens)} to ${fmt(site.shadow.closes)}. Until then, try an exam simulation.`;
      clear(root).append(el('div', { class: 'note' }, el('p', { text }),
        el('a', { class: 'btn', href: '/practice?mode=exam&n=50', text: 'Start a simulation' })));
      return;
    }
    cfg.n = Math.min(site.shadow.items, bank.items.length);
  }
  const sitting = mode === 'shadow' && !cfg.preview;
  cfg.selection = selectBank(bank, site.shadow, sitting);
  if (mode === 'daily' && params.has('misses')) {
    const misses = finalReview(cfg.selection.items, getHistory(), daysLeft(cfg.examDate));
    if (misses.length) {
      cfg.selection = { ...cfg.selection, items: misses };
      cfg.mode = 'misses';
      cfg.n = misses.length;
    }
  }
  const available = cfg.selection.items;
  if (!available.length || (cfg.unit && !available.some(it => it.unit_id === cfg.unit))) {
    clear(root).append(el('p', { text: 'No questions available for this selection.' }), el('a', { href: '/akt', text: 'Back to AKT' }));
    return;
  }
  if (cfg.mode === 'daily' && !pickItems(available, 'daily', cfg.n, cfg.unit, cfg.examDate).length) {
    clear(root).append(el('div', { class: 'card' },
      el('h2', { text: "You're up to date" }),
      el('p', { text: 'Nothing is due for review today and you have seen every question. Come back tomorrow, or try a timed simulation.' }),
      el('div', { class: 'row' }, el('a', { class: 'btn', href: '/practice?mode=exam&n=50', text: 'Start a simulation' }), el('a', { class: 'btn btn-ghost', href: '/akt', text: 'Back to AKT' }))));
    return;
  }
  const session = new Session(root, cfg, bank);
  let saved = store.get(session.key, null);
  const validIds = new Set(available.map((i) => i.id));
  // Never resume a shortened, stale or practice-only sitting.
  if (sitting && saved && !saved.finished && (!Array.isArray(saved.ids) || saved.ids.length !== cfg.n ||
      new Set(saved.ids).size !== cfg.n || !saved.ids.every(id => validIds.has(id)))) {
    store.remove(session.key);
    saved = null;
  }
  if (saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length) {
    const ids = saved.ids.filter((id) => validIds.has(id));
    if (!ids.length) {
      store.remove(session.key);
      saved = null;
    } else if (ids.length !== saved.ids.length) {
      const keep = (obj) => Object.fromEntries(ids.filter((id) => obj && obj[id] !== undefined).map((id) => [id, obj[id]]));
      saved = { ...saved, ids, i: Math.min(saved.i || 0, ids.length - 1), answers: keep(saved.answers), flags: keep(saved.flags), revealed: keep(saved.revealed) };
      store.set(session.key, saved);
    }
  }
  const canResume = saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length && saved.ids.every((id) => validIds.has(id));
  if (saved && !saved.finished && !canResume) store.remove(session.key);
  if (mode !== 'taste' && canResume && root.dataset.autostart === undefined) {
    clear(root).append(el('div', { class: 'card' },
      el('p', { text: `You have an unfinished ${cfg.title.toLowerCase()} (${Object.keys(saved.answers || {}).length} of ${saved.ids.length} answered).` }),
      el('div', { class: 'row' },
        el('button', { class: 'btn', type: 'button', text: 'Resume', onclick: () => session.start(true) }),
        el('button', { class: 'btn btn-ghost', type: 'button', text: 'Start again', onclick: () => session.start(false) }))));
    return;
  }
  session.start(false);
}

async function renderHub(root) {
  const [all, site] = await Promise.all([getData('akt-items'), getData('site')]);
  let auth = {};
  let timer;
  function refresh() {
    const focused = root.querySelector('a:focus')?.getAttribute('href');
    showProgress(root, all, site, auth);
    if (focused) [...root.querySelectorAll('a')].find(a => a.getAttribute('href') === focused)?.focus({ preventScroll: true });
    clearTimeout(timer);
    const delay = Date.parse(site.shadow.closes) + 1 - Date.now();
    timer = setTimeout(refresh, Math.min(delay > 0 ? delay : Infinity, nextCalendarDelay()));
  }
  window.addEventListener('storage', refresh);
  let generation = 0;
  async function recheck(force = true) {
    const token = ++generation;
    refresh();
    const current = await getAuth(force);
    if (token !== generation) return;
    auth = current;
    refresh();
  }
  window.addEventListener('pageshow', e => { if (e.persisted) recheck(); });
  window.addEventListener('focus', () => recheck());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  await recheck(false);
}

function showProgress(root, all, site, auth) {
  const bank = selectBank(all, site.shadow, false);
  const exam = site.exams.find((e) => e.id === 'racgp-akt');
  const sitting = nextSitting(exam);
  const total = document.querySelector('[data-practice-count]');
  if (total) total.textContent = String(bank.items.length);
  for (const cell of document.querySelectorAll('[data-unit-count]')) {
    cell.textContent = String(bank.items.filter(i => i.unit_id === cell.dataset.unitCount).length);
  }
  const activeIds = new Set(bank.items.map((i) => i.id));
  const { answered, correct } = lifetimeStats(activeIds);
  const days = sitting ? daysLeft(sitting.date) : null;
  const active = Object.entries(store.get('akt-history', {})).filter(([id]) => activeIds.has(id));
  const due = active.filter(([, r]) => r && dueDay(r, sitting?.date) <= today()).length;
  const unseen = bank.items.length - active.length;
  const perDay = days && days > 0 ? Math.max(10, Math.ceil(unseen / Math.max(1, days - 2))) : 20;
  const resting = store.get('rest-date', '') === new Date().toDateString();
  const misses = finalReview(bank.items, getHistory(), days);
  const signInCard = auth.enabled && !auth.user
    ? el('div', { class: 'card auth-gate' },
      el('p', { class: 'muted', text: 'Sign in with Google for full AKT practice, timed simulations, your daily plan and the Shadow Sitting. Free during alpha.' }),
      el('div', { class: 'row' }, googleButton('Sign in with Google', '/akt', 'btn btn-google')))
    : null;
  clear(root).append(el('div', { class: 'stack' },
    signInCard,
    days > 0 && days <= 2 ? checklist('akt', sitting.date) : null,
    el('div', { class: 'grid' },
      el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Next sitting' }),
        el('p', { class: 'stat', text: days === 0 ? 'Today' : days > 0 ? `${days} days` : 'TBC' }),
        el('p', { class: 'muted', text: sitting ? `AKT ${sitting.id}, ${new Date(sitting.date + 'T12:00:00').toLocaleDateString('en-AU', { dateStyle: 'long' })}` : '' })),
      el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Answered on this device' }),
        el('p', { class: 'stat', text: String(answered) }),
        el('p', { class: 'muted', text: answered ? `${Math.round((100 * correct) / answered)}% correct · ${practiceBand(correct, answered) === 'insufficient' ? 'answer 30+ questions for a band' : `band ${practiceBand(correct, answered)}`}` : 'Start with the readiness check' })),
      el('div', { class: 'card' }, el('p', { class: 'muted', text: resting ? 'Rest day' : "Today's plan" }),
        el('p', { class: 'stat', text: resting ? "Practice is optional" : misses.length ? `${misses.length} confident misses` : `${Math.min(perDay, due + unseen)} questions` }),
        el('p', { class: 'muted', text: `${due} due for review, ${unseen} not yet seen` }),
        misses.length ? el('a', { class: 'btn btn-sm', href: '/practice?mode=daily&misses=1', text: 'Review confident misses' }) :
        due + unseen > 0
          ? el('a', { class: 'btn btn-sm', href: `/practice?mode=daily&n=${Math.min(perDay, due + unseen)}`, text: 'Start today' })
          : el('p', { class: 'status status-good', text: 'All caught up for today.' })))));
}

const root = document.querySelector('[data-practice]');
if (root) mount(root).catch(() => { root.textContent = 'Could not load questions. Please refresh.'; });
const hub = document.querySelector('[data-akt-hub]');
if (hub) renderHub(hub).catch(() => { /* hub is optional */ });

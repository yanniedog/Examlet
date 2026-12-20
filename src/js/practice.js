// AKT practice engine: taste (home), readiness check, tutor, exam simulation,
// daily spaced repetition and the Shadow Sitting. Everything runs on device.
import { citation, optionNotes, reportDialog } from './item.js';
import { getAuth, renderAuthGate, googleButton } from './auth.js';
import { $, el, clear, store, getData, submit, getStats, setStatus, fmtTime, shuffle, setWidth, lifetimeStats, practiceBand, dialog, daysUntil, readinessScore, snapshotReadiness } from './core.js';

const DAY = 86400000;
const BOX_DAYS = [0, 1, 3, 7, 14, 30];
const today = () => Math.floor(Date.now() / DAY);

const MODES = {
  taste: { title: 'Try five questions', n: 5, feedback: 'instant', timing: 'untimed' },
  check: { title: 'Readiness check', n: 15, feedback: 'end', timing: 'exam' },
  tutor: { title: 'Revision', n: 20, feedback: 'instant', timing: 'untimed' },
  daily: { title: "Today's plan", n: 20, feedback: 'instant', timing: 'untimed' },
  exam: { title: 'Exam simulation', n: 50, feedback: 'end', timing: 'exam' },
  shadow: { title: 'Shadow Sitting', n: 50, feedback: 'end', timing: 'exam' },
};

function getHistory() { return store.get('akt-history', {}); }
function record(id, right) {
  const h = getHistory();
  const r = h[id] || { seen: 0, right: 0, box: 0, due: today() };
  r.seen += 1;
  if (right) r.right += 1;
  r.box = right ? Math.min(BOX_DAYS.length - 1, r.box + 1) : 0;
  r.due = today() + BOX_DAYS[r.box];
  r.last = Date.now();
  h[id] = r;
  return store.set('akt-history', h);
}

/** Pick n items: stratified across units, favouring weak units and due reviews. */
export function pickItems(items, mode, n, unit) {
  let pool = unit ? items.filter((i) => i.unit_id === unit) : items.slice();
  const h = getHistory();
  if (mode === 'daily') {
    const due = pool.filter((i) => h[i.id] && h[i.id].due <= today());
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

function readiness() {
  return getData('akt-items').then((bank) => readinessScore(bank));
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
    this.key = `session:${cfg.mode}`;
    this.state = null;
    this.tick = null;
  }

  start(resume) {
    this.byId = Object.fromEntries(this.bank.items.map((it) => [it.id, it]));
    const saved = store.get(this.key, null);
    if (resume && saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length && saved.ids.every((id) => this.byId[id])) {
      this.state = saved;
    } else {
      const picked = pickItems(this.bank.items, this.cfg.mode, this.cfg.n, this.cfg.unit);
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

  save() {
    this.sessionFailed = !store.set(this.key, this.state);
  }

  updateSaveNotice() {
    const message = [
      this.sessionFailed && 'This session could not be saved. You can keep practising, but reloading may lose progress.',
      this.historyFailed && 'Some answers were not saved to your history. Your answers are still here. Review them in this tab before leaving.',
    ].filter(Boolean).join(' ');
    let notice = $('[data-save-notice]', this.root);
    if (!message) {
      notice?.remove();
      return;
    }
    if (!notice) {
      notice = el('p', { class: 'status status-bad', role: 'status', 'data-save-notice': '' });
      this.root.prepend(notice);
    }
    if (notice.textContent !== message) notice.textContent = message;
  }

  startClock() {
    clearInterval(this.tick);
    let last = Date.now();
    this.tick = setInterval(() => {
      const now = Date.now();
      this.state.elapsed += (now - last) / 1000;
      last = now;
      this.updateTimer();
      if (this.state.elapsed >= this.state.limit) this.finish();
      else if (Math.floor(this.state.elapsed) % 5 === 0) {
        this.save();
        this.updateSaveNotice();
      }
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

  choose(key) {
    const item = this.current();
    if (this.cfg.feedback === 'instant' && this.state.revealed[item.id]) return;
    this.state.answers[item.id] = key;
    if (this.cfg.feedback === 'instant') {
      this.state.revealed[item.id] = true;
      if (!record(item.id, key === item.answer[0])) this.historyFailed = true;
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

  finish() {
    if (this.state.finished) return;
    clearInterval(this.tick);
    this.state.finished = true;
    if (this.cfg.feedback === 'end') {
      for (const id of this.state.ids) {
        const a = this.state.answers[id];
        if (a && !record(id, a === this.byId[id].answer[0])) this.historyFailed = true;
      }
    }
    store.set('sessions-completed', store.get('sessions-completed', 0) + 1);
    Promise.all([getData('akt-items'), getData('site')]).then(([b, st]) => snapshotReadiness(b, st)).catch(() => {});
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
      }, el('span', { class: 'key', 'aria-hidden': 'true', text: o.key }), el('span', { text: o.text })));
    }));
    const q = el('section', { class: 'question', 'aria-labelledby': 'q-title' },
      el('h2', { class: 'sr-only', id: 'q-title', text: `Question ${s.i + 1} of ${s.ids.length}` }),
      el('p', { class: 'stem', tabindex: '-1', 'data-stem': '', text: item.stem }),
      el('p', { class: 'lead', text: item.lead_in }),
      opts);
    if (revealed) {
      const right = chosen === item.answer[0];
      q.append(el('div', { class: 'explain', role: 'status' },
        el('p', {}, el('span', { class: `pill ${right ? 'pill-good' : 'pill-bad'}`, text: right ? 'Correct' : `Answer: ${item.answer[0]}` }), ' ',
          el('span', { class: 'muted', text: `${item.unit} · ${item.topic}` })),
        el('p', { text: item.explanation }),
        optionNotes(item),
        citation(item, () => reportDialog(item))));
    } else if (this.cfg.feedback === 'instant') {
      q.append(el('p', { class: 'muted small', text: `Choose an answer or use keys A to ${item.options[item.options.length - 1].key}.` }));
    }
    return q;
  }

  render() {
    const s = this.state;
    const root = clear(this.root);
    this.updateSaveNotice();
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
          el('p', { class: 'muted', text: `Question ${s.i + 1} of ${s.ids.length}` })),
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

  async renderResults() {
    const s = this.state;
    const root = clear(this.root);
    this.updateSaveNotice();
    let right = 0;
    const perUnit = {};
    for (const id of s.ids) {
      const it = this.byId[id];
      const u = perUnit[it.unit] || (perUnit[it.unit] = { n: 0, r: 0 });
      u.n += 1;
      if (s.answers[id] === it.answer[0]) { right += 1; u.r += 1; }
    }
    const pct = Math.round((100 * right) / s.ids.length);
    const scoreCard = el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Score' }),
      el('p', { class: 'score-ring', text: `${pct}%` }),
      el('p', { class: 'muted', text: `${right} of ${s.ids.length} correct${s.limit ? ` in ${fmtTime(Math.min(s.elapsed, s.limit))}` : ''}` }));
    root.append(el('h2', { text: `${this.cfg.title}: results` }),
      el('div', { class: 'grid' },
        scoreCard,
        el('div', { class: 'card', 'data-readiness': '' }, el('p', { class: 'muted', text: 'Readiness score' }), el('p', { class: 'score-ring', text: '…' }),
          el('p', { class: 'muted small', text: 'Based on saved answers on this device, weighted by curriculum coverage. After each sitting we publish how readiness bands compared with real results.' }))));
    const score = await readiness();
    $('[data-readiness] .score-ring', root).textContent = score === null ? 'Answer 15+' : String(score);

    if (this.cfg.mode === 'shadow') {
      store.set(`shadow-result:${this.cfg.shadowId}`, { pct, at: new Date().toISOString() });
      root.append(await this.shadowPanel(pct));
    }

    const bars = el('div', { class: 'bars' });
    for (const [unit, u] of Object.entries(perUnit).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n)) {
      const b = el('span');
      setWidth(b, (100 * u.r) / u.n);
      bars.append(el('div', { class: 'bar-row' }, el('span', { text: unit }), el('div', { class: 'bar', 'aria-hidden': 'true' }, b), el('span', { text: `${u.r}/${u.n}` })));
    }
    root.append(el('section', { class: 'section' }, el('h3', { text: 'By curriculum area, weakest first' }), bars));

    const review = el('section', { class: 'section' }, el('h3', { text: 'Review' }));
    let suggestedReview = false;
    s.ids.forEach((id, n) => {
      const it = this.byId[id];
      const a = s.answers[id];
      const ok = a === it.answer[0];
      const details = el('details', { class: 'card' },
        el('summary', {}, `${n + 1}. `, el('span', { class: `pill ${ok ? 'pill-good' : 'pill-bad'}`, text: ok ? 'Correct' : a ? 'Incorrect' : 'Unanswered' }), ` ${it.topic}`),
        el('p', { text: it.stem }), el('p', { class: 'lead', text: it.lead_in }),
        el('ul', {}, it.options.map((o) => el('li', { text: `${o.key}. ${o.text}${o.key === it.answer[0] ? '  (answer)' : ''}${o.key === a && !ok ? '  (your choice)' : ''}` }))),
        el('p', { text: it.explanation }), optionNotes(it), citation(it, () => reportDialog(it)));
      review.append(details);
      if (this.cfg.mode === 'taste' && !suggestedReview && a && !ok) {
        suggestedReview = true;
        scoreCard.append(
          el('h3', { text: it.topic }),
          el('p', { text: `You chose ${a}. The answer was ${it.answer[0]}.` }),
          el('p', { text: it.option_notes?.[a] || it.explanation }),
          el('button', { class: 'btn', type: 'button', text: `Review question ${n + 1}`, onclick: () => {
            details.open = true;
            details.querySelector('summary').focus();
            details.scrollIntoView({ block: 'start' });
          } }),
        );
      }
    });
    root.append(review);
    const heading = root.querySelector('h2');
    heading.setAttribute('tabindex', '-1');
    heading.focus();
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
    root.append(next);
    pmfCard(root);
  }

  async shadowPanel(pct) {
    const box = el('div', { class: 'card' }, el('h3', { text: 'Shadow Sitting' }));
    // Keep the existing bounded score submission ahead of onward navigation.
    const sittingOpen = !this.cfg.shadowCloses || Date.now() <= Date.parse(this.cfg.shadowCloses);
    if (sittingOpen && store.get('shadow-submitted', null) !== this.cfg.shadowId) {
      const res = await submit({ kind: 'shadow', sitting: this.cfg.shadowId, pct: Math.round(pct) });
      if (res.ok) store.set('shadow-submitted', this.cfg.shadowId);
      else box.append(el('p', { class: 'status status-bad', role: 'status',
        text: res.error || 'Could not submit your score. Please sign in and try again.' }));
    }
    const status = el('p', { class: 'status', role: 'status', text: 'Checking comparison availability…' });
    box.append(status);
    // The public comparison can settle after the personal review is usable.
    this.updateShadowStatus(pct, status).catch(() => {
      setStatus(status, 'The comparison is unavailable right now.', 'bad');
    });
    return box;
  }

  async updateShadowStatus(pct, status) {
    let timer;
    let stats;
    try {
      stats = await Promise.race([
        getStats(),
        new Promise(resolve => { timer = setTimeout(() => resolve(null), 5000); }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    if (!stats) return setStatus(status, 'The comparison is unavailable right now.', 'bad');
    const dist = stats.all(`shadow:${this.cfg.shadowId}`);
    const n = dist.reduce((t, r) => t + r.n, 0);
    const below = dist.filter((r) => Number(r.k2) < pct - (pct % 2)).reduce((t, r) => t + r.n, 0);
    setStatus(status, n >= this.cfg.minN
      ? `You scored higher than ${Math.round((100 * below) / n)}% of ${n} Examlet sitters so far (updates every few minutes).`
      : `Comparisons appear once at least ${this.cfg.minN} Examlet sitters have finished (${n} so far).`, 'good');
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
            : 'You can try five questions free on the home page. Sign in with your Google account to unlock full AKT practice, timed simulations and your daily plan. Free during alpha.'),
        next: `${location.pathname}${location.search}`,
      });
      return;
    }
  }
  const base = MODES[isPreview ? 'taste' : mode] || MODES.tutor;
  const [bank, site] = await Promise.all([getData('akt-items'), getData('site')]);
  const exam = site.exams.find((e) => e.id === 'racgp-akt');
  const n = isPreview ? 5 : Math.min(Number(root.dataset.n || params.get('n') || base.n) || base.n, bank.items.length);
  const timing = isPreview ? base.timing : params.get('timing') || base.timing;
  const cfg = {
    ...base, mode: isPreview ? 'taste' : mode, n, timing, unit: isPreview ? '' : params.get('unit') || '',
    secondsPerItem: exam.seconds_per_item, shadowId: site.shadow.id, shadowCloses: site.shadow.closes, minN: site.shadow.min_n_for_percentile,
  };
  if (mode === 'shadow') {
    const now = Date.now();
    const mine = store.get(`shadow-result:${site.shadow.id}`, null);
    if (now > Date.parse(site.shadow.closes) && mine && !params.has('preview')) {
      // Submissions are closed, but your own result and the comparison stay readable.
      const session = new Session(root, cfg, bank);
      clear(root).append(el('h2', { tabindex: '-1', text: 'Your Shadow Sitting result' }),
        el('p', { class: 'score-ring', text: `${mine.pct}%` }), await session.shadowPanel(mine.pct));
      return;
    }
    if (now < Date.parse(site.shadow.opens) || now > Date.parse(site.shadow.closes)) {
      if (!params.has('preview')) {
        const fmt = (iso) => new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' });
        const text = now > Date.parse(site.shadow.closes)
          ? `The Shadow Sitting closed on ${fmt(site.shadow.closes)}. You can still sit a timed simulation.`
          : `The Shadow Sitting is open from ${fmt(site.shadow.opens)} to ${fmt(site.shadow.closes)}. Until then, try an exam simulation.`;
        clear(root).append(el('div', { class: 'note' }, el('p', { text }),
          el('a', { class: 'btn', href: '/practice?mode=exam&n=50', text: 'Start a simulation' })));
        return;
      }
      cfg.shadowId = `${site.shadow.id}-preview`;
    }
    cfg.n = Math.min(site.shadow.items, bank.items.length);
  }
  if (mode === 'daily' && !pickItems(bank.items, 'daily', cfg.n, cfg.unit).length) {
    clear(root).append(el('div', { class: 'card' },
      el('h2', { text: "You're up to date" }),
      el('p', { text: 'Nothing is due for review today and you have seen every question. Come back tomorrow, or try a timed simulation.' }),
      el('div', { class: 'row' }, el('a', { class: 'btn', href: '/practice?mode=exam&n=50', text: 'Start a simulation' }), el('a', { class: 'btn btn-ghost', href: '/akt', text: 'Back to AKT' }))));
    return;
  }
  const session = new Session(root, cfg, bank);
  let saved = store.get(`session:${mode}`, null);
  const validIds = new Set(bank.items.map((i) => i.id));
  if (saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length) {
    const ids = saved.ids.filter((id) => validIds.has(id));
    if (!ids.length) {
      store.remove(`session:${mode}`);
      saved = null;
    } else if (ids.length !== saved.ids.length) {
      const keep = (obj) => Object.fromEntries(ids.filter((id) => obj && obj[id] !== undefined).map((id) => [id, obj[id]]));
      saved = { ...saved, ids, i: Math.min(saved.i || 0, ids.length - 1), answers: keep(saved.answers), flags: keep(saved.flags), revealed: keep(saved.revealed) };
      store.set(`session:${mode}`, saved);
    }
  }
  const canResume = saved && !saved.finished && Array.isArray(saved.ids) && saved.ids.length && saved.ids.every((id) => validIds.has(id));
  if (saved && !saved.finished && !canResume) store.remove(`session:${mode}`);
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
  const [bank, site] = await Promise.all([getData('akt-items'), getData('site')]);
  // Local progress must not wait for the account request.
  let auth;
  let previous;
  const refresh = () => {
    previous = showProgress(root, bank, site, auth, previous);
  };
  refresh();
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === 'examlet:v1:akt-history') refresh();
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  auth = await getAuth();
  refresh();
}

function showProgress(root, bank, site, auth, previous) {
  const exam = site.exams.find((e) => e.id === 'racgp-akt');
  const sitting = exam.sittings[0];
  const activeIds = new Set(bank.items.map((i) => i.id));
  const { answered, correct } = lifetimeStats(activeIds);
  const days = sitting ? daysUntil(sitting.date) : null;
  const active = Object.entries(store.get('akt-history', {})).filter(([id]) => activeIds.has(id));
  const due = active.filter(([, r]) => r && r.due <= today()).length;
  const unseen = bank.items.length - active.length;
  const perDay = days && days > 0 ? Math.max(10, Math.ceil(unseen / Math.max(1, days - 2))) : 20;
  const needsSignIn = Boolean(auth?.enabled && !auth.user);
  const summary = [answered, correct, days, due, unseen, needsSignIn].join('|');
  if (summary === previous) return previous;
  const focused = root.querySelector(':focus');
  const signInCard = needsSignIn
    ? el('div', { class: 'card auth-gate' },
      el('p', { class: 'muted', text: 'Sign in with Google to unlock full AKT practice, timed simulations, your daily plan and the Shadow Sitting. Free during alpha.' }),
      el('div', { class: 'row' }, googleButton('Sign in with Google', '/akt', 'btn btn-google')))
    : null;
  clear(root).append(el('div', { class: 'stack' },
    signInCard,
    el('div', { class: 'grid' },
      el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Next sitting' }),
        el('p', { class: 'stat', text: days !== null && days > 0 ? `${days} days` : 'TBC' }),
        el('p', { class: 'muted', text: sitting ? `AKT ${sitting.id}, ${new Date(sitting.date).toLocaleDateString('en-AU', { dateStyle: 'long' })}` : '' })),
      el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Answered on this device' }),
        el('p', { class: 'stat', text: String(answered) }),
        el('p', { class: 'muted', text: answered ? `${Math.round((100 * correct) / answered)}% correct · ${practiceBand(correct, answered) === 'insufficient' ? 'answer 30+ questions for a band' : `band ${practiceBand(correct, answered)}`}` : 'Start with the readiness check' })),
      el('div', { class: 'card' }, el('p', { class: 'muted', text: "Today's plan" }),
        el('p', { class: 'stat', text: `${Math.min(perDay, due + unseen)} questions` }),
        el('p', { class: 'muted', text: `${due} due for review, ${unseen} not yet seen` }),
        due + unseen > 0
          ? el('a', { class: 'btn btn-sm', href: `/practice?mode=daily&n=${Math.min(perDay, due + unseen)}`, text: 'Start today' })
          : el('p', { class: 'status status-good', tabindex: '-1', text: 'All caught up for today.' })))));
  if (focused) {
    const selector = focused.tagName === 'BUTTON' ? 'button' : 'a, .status-good';
    root.querySelector(selector)?.focus({ preventScroll: true });
  }
  return summary;
}

const root = document.querySelector('[data-practice]');
if (root) mount(root).catch(() => { root.textContent = 'Could not load questions. Please refresh.'; });
const hub = document.querySelector('[data-akt-hub]');
if (hub) renderHub(hub).catch(() => { /* hub is optional */ });

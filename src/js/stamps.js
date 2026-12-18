// StAMPS rehearsal studio: solo (timed, optional on-device recording, self-score),
// partner mode (examiner script / candidate view over your own video call) and
// a full timed circuit. Recordings never leave the device.
import { checkNote } from './guard.js';
import { $, el, clear, store, getData, submit, setStatus, fmtTime, dialog } from './core.js';

let READ_S = 300;
let ANSWER_S = 600;
let CIRCUIT_READ_S = 600;

class Countdown {
  constructor(node, seconds, onDone) {
    this.node = node;
    this.left = seconds;
    this.onDone = onDone;
    this.running = false;
    this.paint();
  }
  paint() {
    this.node.textContent = fmtTime(this.left);
    this.node.classList.toggle('timer-low', this.left <= 60);
  }
  start() {
    if (this.running) return;
    this.running = true;
    let last = Date.now();
    this.id = setInterval(() => {
      const now = Date.now();
      this.left -= (now - last) / 1000;
      last = now;
      if (this.left <= 0) { this.left = 0; this.stop(); this.paint(); this.onDone?.(); return; }
      this.paint();
    }, 250);
  }
  stop() { this.running = false; clearInterval(this.id); }
  toggle() { if (this.running) this.stop(); else this.start(); }
}

const ANCHOR_KEYS = (a) => Object.keys(a || {});
const isVisible = (sc) => !Array.isArray(sc.open_issues) || sc.open_issues.length === 0;

function renderProfile(text) {
  const nodes = [];
  let list = null;
  const flush = () => { if (list) { nodes.push(el('ul', {}, list)); list = null; } };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith('- ')) {
      list = list || [];
      list.push(el('li', { text: line.slice(2).trim() }));
      continue;
    }
    flush();
    if (line.startsWith('## ')) nodes.push(el('h3', { text: line.slice(3).trim() }));
    else if (line.startsWith('# ')) nodes.push(el('h3', { text: line.slice(2).trim() }));
    else nodes.push(el('p', { text: line }));
  }
  flush();
  return nodes;
}

function reviewBadge(sc) {
  const human = sc.status !== 'draft' && Array.isArray(sc.reviewers) && sc.reviewers.some((r) => !String(r).startsWith('panel:'));
  if (human) return el('span', { class: 'pill pill-good', text: `Reviewed by ${sc.reviewers.join(', ')}` });
  if ((Array.isArray(sc.ai_reviewers) && sc.ai_reviewers.length) || sc.status === 'ai-reviewed') {
    return el('span', { class: 'pill pill-warn', text: 'AI-reviewed, clinician review pending' });
  }
  return el('span', { class: 'pill pill-warn', text: 'AI-drafted, clinician review in progress' });
}

function sourceList(sources) {
  return (sources || []).flatMap((s, i) => {
    const label = `${s.title} (${s.publisher}${s.version ? `, ${s.version}` : ''})`;
    const node = s.url && s.url.startsWith('https://')
      ? el('a', { href: s.url, target: '_blank', rel: 'noopener', text: label })
      : label;
    return i ? ['; ', node] : [node];
  });
}

const strList = (title, items) => items?.length
  ? el('div', {}, el('p', { class: 'lead', text: title }),
    el('ul', {}, items.map((x) => el('li', { text: typeof x === 'string' ? x : x.point || String(x) }))))
  : null;

function reportDialog(sc) {
  const status = el('p', { class: 'status', role: 'status' });
  const kind = el('select', { id: 'err-kind', name: 'kind' },
    ['incorrect-answer', 'outdated-guideline', 'unclear-wording', 'typo', 'other'].map((k) =>
      el('option', { value: k, text: k.replace('-', ' ').replace(/^\w/, (c) => c.toUpperCase()) })));
  const note = el('textarea', { id: 'err-note', name: 'note', maxlength: '280', rows: '3' });
  const send = el('button', { class: 'btn', type: 'submit', text: 'Send report' });
  const form = el('form', {},
    el('p', { text: `Scenario ${sc.id}. Thank you: every confirmed error goes on the public error log.` }),
    el('div', { class: 'field' }, el('label', { for: 'err-kind', text: 'What is wrong?' }), kind),
    el('div', { class: 'field' }, el('label', { for: 'err-note', text: 'Details (optional, up to 280 characters)' }),
      note, el('span', { class: 'hint', text: 'Please do not include personal information or any content from a real exam.' })),
    send, status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problem = await checkNote(note.value);
    if (problem) { setStatus(status, problem, 'bad'); return; }
    send.disabled = true;
    const res = await submit({ kind: 'report', item: sc.id, problem: kind.value, note: note.value.trim() });
    if (res.ok) { setStatus(status, 'Thanks. Report received.', 'good'); form.reset(); }
    else { setStatus(status, res.error || 'Could not send. Please check your connection and try again.', 'bad'); }
    send.disabled = false;
  });
  dialog('Report an error', form);
}

function anchorsFor(data, sc, areaId, q) {
  if (areaId.startsWith('rural')) return q?.rural_management_rubric || data.generic_anchors?.rural;
  if (areaId === 'problem') return sc.problem_definition_rubric || data.generic_anchors?.problem;
  if (areaId === 'communication') return sc.communication_rubric || data.generic_anchors?.communication;
  if (areaId === 'flexibility') return sc.flexibility_rubric || data.generic_anchors?.flexibility;
  return null;
}

class Recorder {
  constructor(host) {
    this.host = host;
    this.chunks = [];
    this.url = null;
    this.status = el('span', { class: 'muted small', role: 'status' });
    this.btn = el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Record my answer', onclick: () => this.toggle() });
    host.append(el('div', { class: 'row' }, this.btn, this.status));
    if (!('MediaRecorder' in window) || !navigator.mediaDevices?.getUserMedia) {
      this.btn.disabled = true;
      this.status.textContent = 'Recording is not supported in this browser.';
    }
  }
  async toggle() {
    if (this.rec && this.rec.state === 'recording') { this.rec.stop(); return; }
    if (this.acquiring) return; // one microphone request at a time
    this.acquiring = true;
    this.btn.disabled = true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      this.acquiring = false;
      this.btn.disabled = false;
      if (this.closed) return;
      this.status.textContent = 'Microphone permission was not given. You can still practise without recording.';
      return;
    }
    this.acquiring = false;
    this.btn.disabled = false;
    // Permission can arrive after the answering phase ended: release the microphone and don't record.
    if (this.closed) { this.stream.getTracks().forEach((t) => t.stop()); return; }
    this.chunks = [];
    const stream = this.stream;
    this.rec = new MediaRecorder(stream);
    this.rec.addEventListener('dataavailable', (e) => e.data.size && this.chunks.push(e.data));
    this.rec.addEventListener('stop', () => {
      stream.getTracks().forEach((t) => t.stop());
      if (this.url) URL.revokeObjectURL(this.url);
      const blob = new Blob(this.chunks, { type: this.rec.mimeType || 'audio/webm' });
      this.url = URL.createObjectURL(blob);
      this.btn.textContent = 'Record again';
      this.status.textContent = 'Saved on this device only. It is deleted when you leave this page.';
      this.host.append(el('div', { class: 'row' },
        el('audio', { controls: true, src: this.url, preload: 'metadata' }),
        el('a', { class: 'btn btn-ghost btn-sm', href: this.url, download: 'stamps-answer.webm', text: 'Download' })));
    });
    this.rec.start();
    this.btn.textContent = 'Stop recording';
    this.status.replaceChildren(el('span', { class: 'rec-dot', 'aria-hidden': 'true' }), ' Recording. Nothing is uploaded.');
  }
  /** Stop recording (if on) and keep the audio for playback. */
  finish() {
    this.closed = true;
    if (this.rec && this.rec.state === 'recording') this.rec.stop();
  }
  destroy() {
    this.closed = true;
    if (this.rec && this.rec.state === 'recording') this.rec.stop();
    if (this.url) URL.revokeObjectURL(this.url);
  }
}

function scoreSheet(data, sc, onSave) {
  const scores = {};
  const total = el('p', { class: 'stat', text: '0' });
  const max = data.rating_areas.length * data.scale.max;
  const rows = data.rating_areas.map((area, idx) => {
    const qn = area.id.match(/q(\d)$/);
    const q = qn ? sc.questions[Number(qn[1]) - 1] : null;
    const anchors = anchorsFor(data, sc, area.id, q);
    const btns = [];
    for (let v = data.scale.min; v <= data.scale.max; v++) {
      const b = el('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `${area.label}: ${v}`, text: String(v) });
      b.addEventListener('click', () => {
        scores[area.id] = v;
        btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        total.textContent = String(Object.values(scores).reduce((s, x) => s + x, 0));
      });
      btns.push(b);
    }
    return el('div', { class: 'rubric-row' },
      el('p', { class: 'lead', id: `area-${idx}`, text: area.label }),
      el('div', { class: 'scale', role: 'group', 'aria-labelledby': `area-${idx}` }, btns),
      anchors ? el('details', {}, el('summary', { text: 'What each score looks like' }),
        el('ul', {}, ANCHOR_KEYS(anchors).map((k) => el('li', {}, el('strong', { text: `${k}: ` }), anchors[k])))) : null);
  });
  const save = el('button', { class: 'btn', type: 'button', text: 'Save my scores' });
  const status = el('p', { class: 'status', role: 'status' });
  save.addEventListener('click', () => {
    const t = Object.values(scores).reduce((s, x) => s + x, 0);
    const h = store.get('stamps-history', {});
    h[sc.id] = { total: t, max, rated: Object.keys(scores).length, at: new Date().toISOString() };
    store.set('stamps-history', h);
    status.textContent = `Saved on this device: ${t} of ${max}.`;
    onSave?.(t, max);
  });
  return el('section', { class: 'card' }, el('h3', { text: 'Score yourself' }),
    el('p', { class: 'muted', text: `Each area is scored ${data.scale.min} to ${data.scale.max}. Be honest: a 4 is a safe, at-standard answer.` }),
    data.setting?.scoring_note ? el('p', { class: 'muted small', text: data.setting.scoring_note }) : null,
    rows, el('div', { class: 'row between' }, el('div', {}, el('p', { class: 'muted', text: 'Total' }), total), save), status);
}

function scenarioMeta(sc) {
  return [
    sc.at_standard_summary ? el('div', {}, el('p', { class: 'lead', text: 'At-standard summary' }), el('p', { text: sc.at_standard_summary })) : null,
    strList('Critical errors', sc.critical_errors),
    strList('Common pitfalls', sc.pitfalls),
    strList('Learning points', sc.learning_points),
    el('p', { class: 'refs' }, el('strong', { text: 'Sources: ' }), sourceList(sc.sources)),
    el('p', { class: 'row' },
      reviewBadge(sc),
      el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => reportDialog(sc), text: 'Report an error' })),
  ];
}

function modelAnswer(sc) {
  return el('section', { class: 'card' }, el('h3', { text: 'Model answer points' }),
    el('p', { class: 'muted', text: 'Tick what you covered. Essential points are what an at-standard answer must include.' }),
    sc.questions.map((q) => el('div', {},
      el('p', { class: 'lead', text: `Question ${q.n}: ${q.prompt}` }),
      el('ul', { class: 'options' }, q.model_answer.map((m) => el('li', {}, el('label', { class: 'check' },
        el('input', { type: 'checkbox' }), el('span', {}, m.tier && m.tier !== 'expected' ? el('strong', { text: `${m.tier}: ` }) : null, m.point))))))),
    scenarioMeta(sc));
}

function runSolo(root, data, sc, { onDone, onScore, circuitLabel } = {}) {
  clear(root);
  const timerNode = el('span', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining' });
  const phase = el('p', { class: 'phase' });
  const body = el('div', { class: 'stack' });
  const side = el('div', { class: 'stack' });
  const pauseBtn = el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Pause' });
  root.append(el('div', { class: 'app-bar' }, el('div', {}, phase, el('h2', { tabindex: '-1', text: sc.title })), el('div', { class: 'row' }, timerNode, pauseBtn)),
    el('div', { class: 'studio' }, body, side));
  let timer;
  let recorder;
  pauseBtn.addEventListener('click', () => { timer?.toggle(); pauseBtn.textContent = timer?.running ? 'Pause' : 'Resume'; });
  const brief = () => el('div', { class: 'card' }, el('p', { class: 'muted', text: `${data.setting.name}` }), el('p', { text: sc.candidate_info }));

  const reading = () => {
    phase.textContent = `${circuitLabel ? `${circuitLabel} · ` : ''}Reading time`;
    timer?.stop();
    timer = new Countdown(timerNode, READ_S, answering);
    clear(body).append(brief(), el('button', { class: 'btn btn-lg', type: 'button', text: 'Start answering', onclick: answering }));
    clear(side).append(el('div', { class: 'note' }, el('p', { text: 'Read the scenario and plan. In the real assessment an examiner reads each question aloud and you answer out loud. Practise speaking, not typing.' })));
    timer.start();
  };

  let qi = 0;
  const answering = () => {
    timer?.stop();
    timer = new Countdown(timerNode, ANSWER_S, scoring);
    timer.start();
    qi = 0;
    clear(side).append(brief());
    recorder = new Recorder(side);
    showQuestion();
  };

  const showQuestion = () => {
    const q = sc.questions[qi];
    phase.textContent = `Answering · question ${q.n} of ${sc.questions.length}`;
    const last = qi === sc.questions.length - 1;
    clear(body).append(
      q.reveal ? el('div', { class: 'reveal' }, el('p', { text: q.reveal })) : null,
      el('p', { class: 'prompt', text: q.prompt }),
      el('p', { class: 'muted', text: `Aim for about ${Math.round((q.time_guide_s || 200) / 60)} minutes. Say your answer out loud.` }),
      last && sc.flexibility_twist ? el('details', { class: 'card' }, el('summary', { text: 'Then the context changes' }), el('p', { text: sc.flexibility_twist }), el('p', { class: 'muted', text: 'How would you adapt your plan?' })) : null,
      el('button', { class: 'btn', type: 'button', text: last ? 'Finish and score' : 'Next question', onclick: () => { if (last) scoring(); else { qi += 1; showQuestion(); } } }));
    body.querySelector('.prompt').setAttribute('tabindex', '-1');
    body.querySelector('.prompt').focus();
  };

  const scoring = () => {
    timer?.stop();
    recorder?.finish();
    phase.textContent = 'Review and score';
    clear(body).append(modelAnswer(sc), scoreSheet(data, sc, (t, max) => { onScore?.(t, max); onDone?.(); }));
    if (onDone) body.append(el('button', { class: 'btn', type: 'button', text: 'Next scenario', onclick: () => { recorder?.destroy(); onDone(); } }));
  };

  reading();
  return () => { timer?.stop(); recorder?.destroy(); };
}

function runExaminer(root, data, sc) {
  const timerNode = el('span', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining' });
  let timer = new Countdown(timerNode, READ_S);
  const phaseSel = el('select', { 'aria-label': 'Timer phase' }, el('option', { value: 'read', text: 'Reading (5 min)' }), el('option', { value: 'answer', text: 'Answering (10 min)' }));
  phaseSel.addEventListener('change', () => { timer.stop(); timer = new Countdown(timerNode, phaseSel.value === 'read' ? READ_S : ANSWER_S); });
  const candidateLink = `${location.origin}/stamps?s=${encodeURIComponent(sc.id)}&mode=candidate`;
  clear(root).append(
    el('div', { class: 'app-bar' }, el('div', {}, el('p', { class: 'phase', text: 'Partner mode · examiner script' }), el('h2', { tabindex: '-1', text: sc.title })),
      el('div', { class: 'row' }, phaseSel, timerNode, el('button', { class: 'btn btn-sm', type: 'button', text: 'Start / pause', onclick: () => timer.toggle() }))),
    el('div', { class: 'note' }, el('p', {}, 'Run this over your own video call. Send your partner the candidate view: ', el('a', { href: candidateLink, text: 'candidate link' }), '. Read each question aloud; reveal new information only when you reach it. Nothing passes through Examlet.')),
    el('div', { class: 'studio' },
      el('div', { class: 'stack' },
        el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Candidate reads' }), el('p', { text: sc.candidate_info })),
        sc.questions.map((q) => el('div', { class: 'card' },
          el('p', { class: 'phase', text: `Question ${q.n}` }),
          q.reveal ? el('div', { class: 'reveal' }, el('p', {}, el('strong', { text: 'Read out first: ' }), q.reveal)) : null,
          el('p', { class: 'prompt', text: q.prompt }),
          q.examiner_prompts?.length ? el('div', {}, el('p', { class: 'lead', text: 'Neutral probes' }), el('ul', {}, q.examiner_prompts.map((p) => el('li', { text: p })))) : null,
          el('details', {}, el('summary', { text: 'Model answer points' }), el('ul', {}, q.model_answer.map((m) => el('li', { text: `${m.tier && m.tier !== 'expected' ? `${m.tier}: ` : ''}${m.point}` })))))),
        sc.flexibility_twist ? el('div', { class: 'card' }, el('p', { class: 'phase', text: 'Context change' }), el('p', { text: sc.flexibility_twist })) : null,
        el('div', { class: 'card' }, scenarioMeta(sc))),
      el('div', { class: 'stack' }, scoreSheet(data, sc))));
}

function runCandidate(root, data, sc) {
  const timerNode = el('span', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining' });
  let timer = new Countdown(timerNode, READ_S);
  clear(root).append(
    el('div', { class: 'app-bar' }, el('div', {}, el('p', { class: 'phase', text: 'Partner mode · candidate view' }), el('h2', { tabindex: '-1', text: sc.title })),
      el('div', { class: 'row' }, timerNode,
        el('button', { class: 'btn btn-sm', type: 'button', text: 'Reading timer', onclick: () => { timer.stop(); timer = new Countdown(timerNode, READ_S); timer.start(); } }),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Answer timer', onclick: () => { timer.stop(); timer = new Countdown(timerNode, ANSWER_S); timer.start(); } }))),
    el('div', { class: 'card' }, el('p', { class: 'muted', text: data.setting.name }), el('p', { text: sc.candidate_info })),
    el('p', { class: 'muted', text: 'Your partner will read the questions aloud.' }));
}

function runCircuit(root, data, circuit) {
  const list = circuit.scenario_ids.map((id) => data.scenarios.find((s) => s.id === id)).filter((s) => s && isVisible(s));
  if (!list.length) { renderHub(root, data); return; }
  const timerNode = el('span', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining' });
  let i = -1;
  let cleanup = null;
  const attempt = {};
  const next = () => {
    cleanup?.();
    i += 1;
    if (i >= list.length) {
      // Only scores saved during this attempt count; skipped scenarios stay unscored.
      const done = Object.values(attempt);
      const total = done.reduce((s, x) => s + x.total, 0);
      const max = done.reduce((s, x) => s + x.max, 0);
      clear(root).append(el('h2', { tabindex: '-1', text: 'Circuit complete' }),
        el('p', { class: 'stat', text: done.length ? `${total} / ${max}` : 'Not scored' }),
        el('p', { class: 'muted', text: `${done.length} of ${list.length} scenarios self-scored in this attempt. Saved on this device only.` }),
        el('a', { class: 'btn', href: '/stamps', text: 'Back to the studio' }));
      return;
    }
    const id = list[i].id;
    cleanup = runSolo(root, data, list[i], { onDone: next, onScore: (total, max) => { attempt[id] = { total, max }; }, circuitLabel: `Scenario ${i + 1} of ${list.length}` });
  };
  const t = new Countdown(timerNode, CIRCUIT_READ_S, next);
  clear(root).append(
    el('div', { class: 'app-bar' }, el('div', {}, el('p', { class: 'phase', text: `${circuit.title} · initial reading` }), el('h2', { tabindex: '-1', text: `Read all ${list.length} scenarios` })),
      el('div', { class: 'row' }, timerNode, el('button', { class: 'btn btn-sm', type: 'button', text: 'Begin scenario 1', onclick: () => { t.stop(); next(); } }))),
    el('div', { class: 'stack' }, list.map((s, n) => el('div', { class: 'card' }, el('p', { class: 'phase', text: `Scenario ${n + 1}` }), el('h3', { text: s.title }), el('p', { text: s.candidate_info })))));
  t.start();
}

function renderHub(root, data) {
  const h = store.get('stamps-history', {});
  const circuits = (data.circuits || []).map((c) => {
    const list = c.scenario_ids.map((id) => data.scenarios.find((x) => x.id === id)).filter((s) => s && isVisible(s));
    if (!list.length) return null;
    return el('section', { class: 'section' },
      el('div', { class: 'row between' }, el('h2', { text: c.title }),
        el('a', { class: 'btn', href: `/stamps?circuit=${encodeURIComponent(c.id)}`, text: 'Run full circuit' })),
      el('div', { class: 'grid' }, list.map((s) => {
        const done = h[s.id];
        return el('div', { class: 'card' },
          el('p', { class: 'card-kicker', text: done ? `Last score ${done.total}/${done.max}` : 'Not tried yet' }),
          el('h3', { text: s.title }),
          el('div', { class: 'row' },
            el('a', { class: 'btn btn-sm', href: `/stamps?s=${encodeURIComponent(s.id)}&mode=solo`, text: 'Solo' }),
            el('a', { class: 'btn btn-ghost btn-sm', href: `/stamps?s=${encodeURIComponent(s.id)}&mode=examiner`, text: 'Partner' })));
      })));
  }).filter(Boolean);
  // Scenarios first; the long town brief stays one click away so it doesn't bury the circuits.
  clear(root).append(
    ...circuits,
    el('section', { class: 'card' },
      el('details', { class: 'town' },
        el('summary', {}, el('h2', { text: `Your town: ${data.setting.name}` }),
          el('span', { class: 'muted small', text: 'Hospital, services, staffing and retrieval. Open it before each scenario.' })),
        renderProfile(data.setting.profile)),
      data.setting.scoring_note ? el('p', { class: 'muted small', text: data.setting.scoring_note }) : null,
      data.disclaimer ? el('p', { class: 'muted small', text: data.disclaimer }) : null));
}

async function mount(root) {
  const data = await getData('stamps');
  const t = data.setting.timing || {};
  READ_S = t.reading_s || READ_S;
  ANSWER_S = t.scenario_s || ANSWER_S;
  CIRCUIT_READ_S = t.pre_exam_reading_s || CIRCUIT_READ_S;
  const p = new URLSearchParams(location.search);
  const visible = new Set(data.scenarios.filter(isVisible).map((s) => s.id));
  const sc = data.scenarios.find((s) => s.id === p.get('s') && visible.has(s.id));
  const rawCircuit = data.circuits.find((c) => c.id === p.get('circuit'));
  const circuit = rawCircuit && rawCircuit.scenario_ids.some((id) => visible.has(id)) ? rawCircuit : null;
  const intro = $('[data-stamps-intro]');
  if ((sc || circuit) && intro) intro.classList.add('hidden');
  if (circuit) runCircuit(root, data, circuit);
  else if (sc && p.get('mode') === 'examiner') runExaminer(root, data, sc);
  else if (sc && p.get('mode') === 'candidate') runCandidate(root, data, sc);
  else if (sc) runSolo(root, data, sc);
  else renderHub(root, data);
  root.querySelector('h2')?.focus();
}

const root = document.querySelector('[data-stamps]');
if (root) mount(root).catch(() => { root.textContent = 'Could not load scenarios. Please refresh.'; });

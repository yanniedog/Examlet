// Content validation shared by the build and the unit tests.
// Returns a list of human-readable problems; empty means valid.
const ITEM_ID = /^akt-[a-z0-9-]+$/;
const KFP_ID = /^kfp-[a-z]{2,4}-\d{3}$/;
const COUNT_WORDS = { 2: 'TWO', 3: 'THREE', 4: 'FOUR' };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = 'ABCDEFGHIJ';
const KEYS_KFP = 'ABCDEFGHIJKLMNOP';

export function validateItems(items, units) {
  const p = [];
  const unitIds = new Set(units.units.map((u) => u.id));
  const topicIds = new Set(units.units.flatMap((u) => u.topics.map((t) => t.id)));
  const seenIds = new Set();
  const seenStems = new Set();
  if (items.schema_version !== 1) p.push('items: schema_version must be 1');
  for (const it of items.items) {
    const at = `item ${it.id}`;
    if (!ITEM_ID.test(it.id)) p.push(`${at}: bad id`);
    if (seenIds.has(it.id)) p.push(`${at}: duplicate id`);
    seenIds.add(it.id);
    if (it.exam !== 'racgp-akt' || it.format !== 'sba') p.push(`${at}: only racgp-akt sba items are supported`);
    if (!unitIds.has(it.unit_id)) p.push(`${at}: unknown unit_id ${it.unit_id}`);
    if (it.topic_id && !topicIds.has(it.topic_id)) p.push(`${at}: unknown topic_id ${it.topic_id}`);
    const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
    if (words(it.stem) < 25 || words(it.stem) > 180) p.push(`${at}: stem should be 25-180 words`);
    if (!it.lead_in || !/\?$/.test(it.lead_in.trim())) p.push(`${at}: lead_in must be a question`);
    if (/\b(not|except|least)\b/i.test(it.lead_in) && /\b(NOT|EXCEPT|LEAST)\b/.test(it.lead_in)) p.push(`${at}: negatively worded lead-in`);
    const opts = it.options || [];
    if (opts.length < 5 || opts.length > 10) p.push(`${at}: AKT items need 5-10 options`);
    opts.forEach((o, i) => { if (o.key !== KEYS[i]) p.push(`${at}: option keys must run A, B, C...`); });
    const texts = opts.map((o) => o.text.trim().toLowerCase());
    if (new Set(texts).size !== texts.length) p.push(`${at}: duplicate options`);
    if (texts.some((t) => /\b(all|none) of the above\b/.test(t))) p.push(`${at}: "all/none of the above" not allowed`);
    if (it.select_count !== 1 || !Array.isArray(it.answer) || it.answer.length !== 1) p.push(`${at}: SBA needs exactly one answer`);
    else if (!opts.some((o) => o.key === it.answer[0])) p.push(`${at}: answer key not among options`);
    if (words(it.explanation) < 40) p.push(`${at}: explanation too short`);
    if (opts.some((o) => !String((it.option_notes || {})[o.key] || '').trim())) p.push(`${at}: option_notes needs a note for every option`);
    if (!Array.isArray(it.sources) || it.sources.length < 1 || it.sources.some((s) => !s.title || !s.publisher)) p.push(`${at}: needs at least one source with title and publisher`);
    for (const f of ['review_by', 'written']) if (!DATE.test(it[f] || '')) p.push(`${at}: ${f} must be YYYY-MM-DD`);
    if (!it.guideline_version) p.push(`${at}: guideline_version required`);
    if (!it.originality || !/original|written new/i.test(it.originality)) p.push(`${at}: originality statement required`);
    if (it.status !== 'reviewed') p.push(`${at}: only panel-reviewed items ship (status must be reviewed)`);
    if (!Array.isArray(it.reviewers) || it.reviewers.length === 0) p.push(`${at}: reviewed items must name reviewers`);
    const stemKey = it.stem.trim().toLowerCase().slice(0, 120);
    if (seenStems.has(stemKey)) p.push(`${at}: duplicate stem`);
    seenStems.add(stemKey);
  }
  return p;
}

export function validateKfp(kfp, units) {
  const p = [];
  const unitIds = new Set(units.units.map((u) => u.id));
  const seenIds = new Set();
  const seenStems = new Set();
  const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
  if (kfp.schema_version !== 1) p.push('kfp: schema_version must be 1');
  if (!Array.isArray(kfp.items) || kfp.items.length === 0) p.push('kfp: items required');
  for (const it of kfp.items || []) {
    const at = `kfp ${it.id}`;
    if (!KFP_ID.test(it.id)) p.push(`${at}: bad id`);
    if (seenIds.has(it.id)) p.push(`${at}: duplicate id`);
    seenIds.add(it.id);
    if (it.exam !== 'racgp-kfp' || it.format !== 'select-n') p.push(`${at}: only racgp-kfp select-n items are supported`);
    if (!unitIds.has(it.unit_id)) p.push(`${at}: unknown unit_id ${it.unit_id}`);
    if (!it.topic) p.push(`${at}: topic required`);
    if (words(it.stem) < 40 || words(it.stem) > 160) p.push(`${at}: stem should be 40-160 words`);
    const n = it.select_count;
    if (![2, 3, 4].includes(n)) p.push(`${at}: select_count must be 2, 3 or 4`);
    else if (!new RegExp(`\\b${COUNT_WORDS[n]}\\b`).test(it.lead_in || '')) p.push(`${at}: lead_in must state the number to select (${COUNT_WORDS[n]})`);
    const opts = it.options || [];
    if (opts.length < 8 || opts.length > 16) p.push(`${at}: KFP items need 8-16 options`);
    opts.forEach((o, i) => { if (o.key !== KEYS_KFP[i]) p.push(`${at}: option keys must run A, B, C...`); });
    const texts = opts.map((o) => String(o.text || '').trim().toLowerCase());
    if (texts.some((t) => !t)) p.push(`${at}: empty option`);
    if (new Set(texts).size !== texts.length) p.push(`${at}: duplicate options`);
    if (texts.some((t) => /\b(all|none) of the above\b/.test(t))) p.push(`${at}: "all/none of the above" not allowed`);
    const ans = Array.isArray(it.answer) ? it.answer : [];
    if (ans.length !== n || new Set(ans).size !== ans.length) p.push(`${at}: answer needs exactly select_count distinct keys`);
    if (ans.some((k) => !opts.some((o) => o.key === k))) p.push(`${at}: answer key not among options`);
    const notes = it.option_notes || {};
    if (opts.some((o) => !String(notes[o.key] || '').trim())) p.push(`${at}: option_notes needs a note for every option`);
    if (words(it.explanation) < 40) p.push(`${at}: explanation too short`);
    if (!Array.isArray(it.sources) || it.sources.length < 1 || it.sources.some((s) => !s.title || !s.publisher)) p.push(`${at}: needs at least one source with title and publisher`);
    for (const f of ['review_by', 'written']) if (!DATE.test(it[f] || '')) p.push(`${at}: ${f} must be YYYY-MM-DD`);
    if (!it.guideline_version) p.push(`${at}: guideline_version required`);
    if (!it.originality || !/original|written new/i.test(it.originality)) p.push(`${at}: originality statement required`);
    if (it.status !== 'reviewed') p.push(`${at}: only panel-reviewed items ship (status must be reviewed)`);
    if (!Array.isArray(it.reviewers) || it.reviewers.length === 0) p.push(`${at}: reviewed items must name reviewers`);
    const stemKey = String(it.stem || '').trim().toLowerCase().slice(0, 120);
    if (seenStems.has(stemKey)) p.push(`${at}: duplicate stem`);
    seenStems.add(stemKey);
  }
  return p;
}

// Ported from the StAMPS bank's check.py (project files), plus the site's own shape rules.
const STAMPS_ID = /^stamps-\d{3}$/;
const STAMPS_FIELDS = ['id', 'slot', 'title', 'difficulty', 'lead_domain', 'domains', 'contexts', 'topics', 'candidate_info', 'questions',
  'problem_definition_rubric', 'communication_rubric', 'at_standard_summary', 'pitfalls', 'learning_points', 'sources', 'guideline_version',
  'review_by', 'written', 'authors', 'reviewers', 'originality', 'status'];
const ANCHOR_BANDS = ['0-2', '3', '4-5', '6-7'];
const TIERS = new Set(['essential', 'expected', 'excellent']);
const DIFFICULTY = new Set(['moderate', 'hard', 'very hard']);
const CIRCUIT_SIZE = 8;
// Candidate-facing text must not name the real exam, other towns or recalled material (sources and originality may).
const STAMPS_BANNED = ['Red Gully', 'Station Creek', 'RGAHS', 'ACRRM', 'StAMPS', 'past exam', 'past paper', 'recalled'];
const STAMPS_CAVEATS = ['human_review', 'pending review', 'review pending', 'clinician review', 'needs verification', 'unverified', 'to be confirmed', 'TBC'];
const STAMPS_UNSCANNED = new Set(['originality', 'sources', 'id', 'reviewers', 'authors']);
const hasBands = (a) => !!a && typeof a === 'object' && Object.keys(a).length === ANCHOR_BANDS.length && ANCHOR_BANDS.every((k) => String(a[k] || '').trim());
const nonEmptyList = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => String(x || '').trim());

export function validateStamps(st) {
  const p = [];
  const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
  if (st.exam !== 'acrrm-stamps') p.push('stamps: exam must be acrrm-stamps');
  if (!st.setting || !st.setting.name) p.push('stamps: setting.name required');
  if (!st.setting?.summary || !nonEmptyList(st.setting?.profile_points)) p.push('stamps: setting needs summary and profile_points (town profile)');
  if (/stampsville/i.test(JSON.stringify(st))) p.push("stamps: never use ACRRM's own fictional town");
  if (!Array.isArray(st.rating_areas) || st.rating_areas.length < 3) p.push('stamps: rating_areas required');
  const whole = JSON.stringify(st).toLowerCase();
  for (const c of STAMPS_CAVEATS) if (whole.includes(c.toLowerCase())) p.push(`stamps: caveat string "${c}" must not ship`);
  const ids = new Set();
  for (const s of st.scenarios || []) {
    const at = `scenario ${s.id}`;
    if (!STAMPS_ID.test(s.id || '')) p.push(`${at}: bad id`);
    if (ids.has(s.id)) p.push(`${at}: duplicate id`);
    ids.add(s.id);
    for (const f of STAMPS_FIELDS) if (s[f] === undefined || s[f] === null || s[f] === '') p.push(`${at}: missing ${f}`);
    if (s.status !== 'reviewed') p.push(`${at}: only panel-reviewed scenarios ship (status must be reviewed)`);
    if (!Array.isArray(s.reviewers) || s.reviewers.length === 0) p.push(`${at}: reviewed scenarios must name reviewers`);
    if (s.difficulty !== undefined && !DIFFICULTY.has(s.difficulty)) p.push(`${at}: difficulty must be moderate, hard or very hard`);
    if (!s.candidate_info || s.candidate_info.length < 200) p.push(`${at}: candidate_info too short`);
    if (words(s.candidate_info) > 200) p.push(`${at}: candidate_info over 200 words`);
    if (!Array.isArray(s.questions) || s.questions.length !== 3) p.push(`${at}: exactly 3 questions`);
    const qs = Array.isArray(s.questions) ? s.questions : [];
    const time = qs.reduce((t, q) => t + (Number(q.time_guide_s) || 0), 0);
    if (time < 540 || time > 600) p.push(`${at}: question time guides add up to ${time}s (540-600)`);
    qs.forEach((q, i) => {
      const aq = `${at}: question ${q.n}`;
      if (q.n !== i + 1) p.push(`${aq}: questions must be numbered 1, 2, 3`);
      if (!q.prompt) p.push(`${aq} needs a prompt`);
      const pts = Array.isArray(q.model_answer) ? q.model_answer : [];
      if (pts.length < 6 || pts.length > 14) p.push(`${aq} needs 6-14 model answer points`);
      if (pts.some((m) => !String(m.point || '').trim() || !TIERS.has(m.tier))) p.push(`${aq}: each model answer point needs text and a tier`);
      if (pts.filter((m) => m.tier === 'excellent').length < 2) p.push(`${aq}: needs at least 2 excellent points`);
      if (!hasBands(q.rural_management_rubric)) p.push(`${aq}: rural_management_rubric needs bands ${ANCHOR_BANDS.join(', ')}`);
    });
    for (const r of ['problem_definition_rubric', 'communication_rubric']) if (!hasBands(s[r])) p.push(`${at}: ${r} needs bands ${ANCHOR_BANDS.join(', ')}`);
    if (!nonEmptyList(s.pitfalls)) p.push(`${at}: pitfalls (critical errors) required`);
    if (!Array.isArray(s.learning_points) || s.learning_points.length < 3) p.push(`${at}: needs at least 3 learning points`);
    if (!Array.isArray(s.sources) || s.sources.length < 2 || s.sources.some((x) => !x.title || !x.publisher)) p.push(`${at}: needs at least two sources with title and publisher`);
    for (const f of ['review_by', 'written']) if (!DATE.test(s[f] || '')) p.push(`${at}: ${f} must be YYYY-MM-DD`);
    if (!s.originality || !/original|written new/i.test(s.originality)) p.push(`${at}: originality statement required`);
    const blob = JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k]) => !STAMPS_UNSCANNED.has(k))));
    for (const b of STAMPS_BANNED) if (new RegExp(`\\b${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(blob)) p.push(`${at}: banned string "${b}"`);
    if (/[<>]|\*\*|```/.test(blob)) p.push(`${at}: markup characters (plain text only)`);
  }
  const circuitIds = new Set();
  const placed = new Map();
  if (!Array.isArray(st.circuits) || st.circuits.length === 0) p.push('stamps: at least one circuit required');
  for (const c of st.circuits || []) {
    if (typeof c.id !== 'string' || !c.id || circuitIds.has(c.id)) p.push(`circuit ${c.id}: id must be a unique non-empty string`);
    circuitIds.add(c.id);
    if (!c.title) p.push(`circuit ${c.id}: title required`);
    const list = Array.isArray(c.scenario_ids) ? c.scenario_ids : [];
    if (list.length !== CIRCUIT_SIZE) p.push(`circuit ${c.id}: needs ${CIRCUIT_SIZE} scenarios, has ${list.length}`);
    list.forEach((id, i) => {
      if (!ids.has(id)) p.push(`circuit ${c.id}: unknown scenario ${id}`);
      if (placed.has(id)) p.push(`circuit ${c.id}: scenario ${id} is already in circuit ${placed.get(id)}`);
      placed.set(id, c.id);
      const sc = (st.scenarios || []).find((x) => x.id === id);
      if (sc && sc.slot !== `${c.id}${i + 1}`) p.push(`circuit ${c.id}: ${id} has slot ${sc.slot}, expected ${c.id}${i + 1}`);
    });
  }
  for (const id of ids) if (!placed.has(id)) p.push(`${id}: not assigned to any circuit`);
  return p;
}

export function validateSite(site) {
  const p = [];
  for (const e of site.exams) {
    for (const s of e.sittings) if (!DATE.test(s.date)) p.push(`site: sitting ${e.id} ${s.id} needs a date`);
    if (e.id.startsWith('acrrm') && e.debrief_enabled) p.push('site: ACRRM debrief must stay disabled (handbook bars sharing assessment information)');
  }
  if (site.debrief.k_threshold < 10) p.push('site: debrief k_threshold must be at least 10');
  if (site.shadow.min_n_for_percentile < 30) p.push('site: shadow percentile needs n >= 30');
  return p;
}

export function validateContent({ site, items, kfp, units, stamps, labs, errata }) {
  const p = [...validateSite(site), ...validateItems(items, units), ...validateKfp(kfp, units), ...validateStamps(stamps)];
  if (!labs.groups || labs.groups.length === 0) p.push('lab values missing');
  if (!Array.isArray(errata.entries)) p.push('errata.entries must be an array');
  const itemIds = new Set([...items.items, ...kfp.items].map((i) => i.id));
  for (const e of errata.entries) if (!itemIds.has(e.item_id)) p.push(`errata: unknown item ${e.item_id}`);
  return p;
}

// ADR-0010 proposal only. The build enforces the hold before reading any bank.
// Passing them grants no source rights or authority to import a bank.
export function assertUniversityHold(entries) {
  if (entries.some(name => name.toLowerCase() === 'uni')) {
    throw new Error('University input blocked under RB-0.2 pending ADR-0010 and a reviewed build change.');
  }
}

const UNI_ID = /^uni-(acc|econ|fin)-[a-z0-9-]+$/;
const UNI_DISCIPLINES = new Set(['accounting', 'economics', 'finance']);
const UNI_LICENCES = new Set(['CC-BY', 'CC-BY-SA', 'PD-AU-verified']);
const UNI_VERBATIM_OK = new Set(['CC-BY', 'CC-BY-SA', 'PD-AU-verified']);
const UNI_ASSESSMENTS = new Set(['final_exam', 'mid_semester_exam', 'sample_exam']);
const UNI_DENY_HOSTS = /coursehero|studocu|chegg|quizlet|scribd|docsity|oneclass|bartleby|brainly/i;
// The source must be hosted on the named institution's own domain (ADR-0010 rule 1). Add an institution here only
// after confirming the domain is the university's own.
export const UNI_DOMAINS = {
  'Massachusetts Institute of Technology': ['mit.edu'],
  'New York University': ['nyu.edu'],
  'University of Bolton': ['greatermanchester.ac.uk', 'bolton.ac.uk'],
  'University of Wisconsin-Madison': ['wisc.edu'],
  'Reed College': ['reed.edu'],
  'University of Toronto': ['utoronto.ca'],
};
const UNI_MIN_AGE_DAYS = 730;
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const onDomain = (host, ds) => (ds || []).some((d) => host === d || host.endsWith(`.${d}`));
const strings = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const keysDeep = (v) => (Array.isArray(v) ? v.flatMap(keysDeep) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [k, ...keysDeep(x)]) : []);
export const UNI_BANNED = [
  /\b(actual|real|genuine|exact|official|verbatim|leaked|recalled)\s+(past\s+)?(exam|test|paper)\s*(question|paper)?s?\b/i,
  /\b(appeared|came up|was asked|were asked)\s+(on|in)\b/i,
  /\b(endorsed|approved|accredited|partner(ed)?|affiliated|official)\b.{0,40}\buniversit/i,
  /\b(predicted|guaranteed|this semester'?s|upcoming)\s+(exam\s+)?questions?\b/i,
  /\b(do|write|complete)\s+(your|my)\s+(assignment|assessment|exam|homework)\b/i,
  /\b(upload|submit|paste)\s+(your\s+)?(assignment|assessment|exam)\b/i,
  /\bask an? (expert|tutor)\b/i,
];

export function uniLabel(b) {
  const ref = /^Part\b/.test(b.question_ref) ? b.question_ref : `Q${String(b.question_ref).replace(/^Q/, '')}`;
  return `Based on ${b.institution} · ${b.unit_code} · ${b.year} ${b.sitting} · ${ref}`;
}

export function validateUni(uni, today = new Date()) {
  const p = [];
  const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
  if (uni.schema_version !== 1) p.push('uni: schema_version must be 1');
  const seen = new Set();
  for (const it of uni.items) {
    const at = `uni ${it.id}`;
    if (!UNI_ID.test(it.id)) p.push(`${at}: bad id`);
    if (seen.has(it.id)) p.push(`${at}: duplicate id`);
    seen.add(it.id);
    if (!UNI_DISCIPLINES.has(it.discipline)) p.push(`${at}: unknown discipline`);
    if (!it.topic) p.push(`${at}: topic required`);
    if (words(it.stem) < 25 || words(it.stem) > 180) p.push(`${at}: stem should be 25-180 words`);
    if (words(it.explanation) < 40) p.push(`${at}: explanation too short`);
    if (keysDeep(it).some((k) => /^(source|original)_?(text|question|wording|stem)s?$/i.test(k))) p.push(`${at}: never store source question text`);
    if (it.format === 'sba') {
      const opts = Array.isArray(it.options) && it.options.every((o) => o && typeof o === 'object') ? it.options : [];
      if (opts.some((o) => !String(o.text || '').trim())) p.push(`${at}: blank option text`);
      if (opts.length < 4 || opts.length > 5) p.push(`${at}: sba needs 4-5 options`);
      opts.forEach((o, i) => { if (o.key !== KEYS[i]) p.push(`${at}: option keys must run A, B, C...`); });
      const texts = opts.map((o) => String(o.text || '').trim().toLowerCase());
      if (new Set(texts).size !== texts.length) p.push(`${at}: duplicate options`);
      if (texts.some((t) => /\b(all|none) of the above\b/.test(t))) p.push(`${at}: "all/none of the above" not allowed`);
      if (!it.lead_in || !/\?$/.test(it.lead_in.trim())) p.push(`${at}: lead_in must be a question`);
      if (!Array.isArray(it.answer) || it.answer.length !== 1 || !opts.some((o) => o.key === it.answer[0])) p.push(`${at}: sba needs one answer among the options`);
      else {
        const key = String(opts.find((o) => o.key === it.answer[0]).text || '').length;
        const longest = Math.max(...opts.filter((o) => o.key !== it.answer[0]).map((o) => String(o.text || '').length));
        if (key > longest * 1.1) p.push(`${at}: key more than 10% longer than every distractor`);
      }
      if (!it.option_notes || opts.some((o) => !String(it.option_notes[o.key] || '').trim())) p.push(`${at}: option_notes needed for every option`);
    } else if (it.format === 'worked') {
      const parts = Array.isArray(it.parts) ? it.parts : [];
      if (parts.length < 2 || parts.length > 4) p.push(`${at}: worked items need 2-4 parts`);
      if (parts.some((x) => !x.label || !x.prompt || !x.answer || !x.working)) p.push(`${at}: every part needs label, prompt, answer and working`);
    } else p.push(`${at}: format must be sba or worked`);
    const b = it.based_on || {};
    for (const f of ['paper_id', 'institution', 'country', 'unit_code', 'unit_name', 'sitting', 'question_ref', 'url']) if (!String(b[f] || '').trim()) p.push(`${at}: based_on.${f} required`);
    const ended = DATE.test(b.sitting_end || '') ? Date.parse(`${b.sitting_end}T00:00:00Z`) : NaN;
    if (!Number.isInteger(b.year) || !Number.isFinite(ended) || String(b.year) !== b.sitting_end.slice(0, 4) || today.getTime() - ended < UNI_MIN_AGE_DAYS * 864e5) p.push(`${at}: sitting_end (YYYY-MM-DD, matching year) must be at least two years ago`);
    if (!Object.hasOwn(UNI_DOMAINS, b.institution) || !onDomain(hostOf(b.url), UNI_DOMAINS[b.institution])) p.push(`${at}: source url must be on ${b.institution}'s own domain (UNI_DOMAINS)`);
    if (!/^https:\/\//.test(b.url || '') || UNI_DENY_HOSTS.test(b.url || '')) p.push(`${at}: source url must be https and not an upload site`);
    if (b.access !== 'open' || b.released_by !== 'institution') p.push(`${at}: only papers the institution itself released openly`);
    if (!UNI_LICENCES.has(b.licence)) p.push(`${at}: licence outside candidate allowlist`);
    if (!UNI_ASSESSMENTS.has(b.assessment_type) || (b.assessment_type !== 'sample_exam' && b.supervised !== true)) p.push(`${at}: only supervised exams or sample exams, never take-home or unsupervised work`);
    if (b.licence === 'CC-BY-SA' && it.item_licence !== 'CC-BY-SA') p.push(`${at}: CC BY-SA item licence required`);
    if (it.mode === 'verbatim') {
      if (!UNI_VERBATIM_OK.has(b.licence) || !String(it.attribution || '').trim()) p.push(`${at}: verbatim needs CC BY/BY-SA or verified public domain plus attribution`);
    } else if (it.mode === 'rewrite') {
      const o = it.originality || {};
      const measured = ['max_shared_run', 'jaccard5', 'shared_numbers'].every((k) => typeof o[k] === 'number' && Number.isFinite(o[k]) && o[k] >= 0);
      if (o.status !== 'pass' || !measured || !(o.max_shared_run < 8) || !(o.jaccard5 < 0.10) || !(o.shared_numbers <= 2)) p.push(`${at}: rewrite must pass the originality test with measured scores`);
    } else p.push(`${at}: mode must be rewrite or verbatim`);
    if (it.label !== uniLabel(b)) p.push(`${at}: label must be "${uniLabel(b)}"`);
    if (!Array.isArray(it.references) || it.references.length < 1 || it.references.some((r) => !r.title || !/^https:\/\//.test(r.url || ''))) p.push(`${at}: needs a public reference with an https url`);
    if (it.status !== 'reviewed') p.push(`${at}: only panel-reviewed items ship`);
    const revs = Array.isArray(it.reviewers)
      ? it.reviewers.map(r => typeof r === 'string' ? r.trim().toLowerCase() : '').filter(Boolean) : [];
    const subject = revs.filter((r) => !/originality|psychometric/.test(r));
    if (revs.length < 3 || revs.some(r => r.includes("originality") && r.includes("psychometric")) || new Set(revs).size !== revs.length || !revs.some((r) => /originality/.test(r)) || !revs.some((r) => /psychometric/.test(r)) || subject.length < 1) p.push(`${at}: needs distinct subject, psychometrician and originality reviewers`);
    const text = strings([it.topic, it.stem, it.lead_in, it.explanation, it.label, it.attribution, it.options, it.option_notes, it.parts, b.adaptation_note]).join('\n');
    for (const re of UNI_BANNED) if (re.test(text)) p.push(`${at}: banned wording ${re}`);
  }
  // Never rebuild a whole source paper: at most 8 items per paper.
  const perPaper = Object.create(null);
  const paperUrl = Object.create(null);
  for (const it of uni.items) {
    const { paper_id: id, url } = it.based_on || {};
    if (!id) continue;
    perPaper[id] = (perPaper[id] || 0) + 1;
    if (paperUrl[url] && paperUrl[url] !== id) p.push(`uni: ${url} is recorded under two paper ids (${paperUrl[url]}, ${id})`);
    paperUrl[url] = id;
  }
  for (const [paper, n] of Object.entries(perPaper)) if (n > 8) p.push(`uni: ${n} items from ${paper}; at most 8 per paper`);
  return p;
}

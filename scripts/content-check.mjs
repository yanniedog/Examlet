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

export function validateStamps(st) {
  const p = [];
  if (st.exam !== 'acrrm-stamps') p.push('stamps: exam must be acrrm-stamps');
  if (!st.setting || !st.setting.name) p.push('stamps: setting.name required');
  if (/stampsville/i.test(JSON.stringify(st))) p.push("stamps: never use ACRRM's own fictional town");
  if (!Array.isArray(st.rating_areas) || st.rating_areas.length < 3) p.push('stamps: rating_areas required');
  const ids = new Set();
  for (const s of st.scenarios) {
    const at = `scenario ${s.id}`;
    if (ids.has(s.id)) p.push(`${at}: duplicate id`);
    if (s.status !== 'reviewed') p.push(`${at}: only panel-reviewed scenarios ship (status must be reviewed)`);
    ids.add(s.id);
    if (!s.candidate_info || s.candidate_info.length < 200) p.push(`${at}: candidate_info too short`);
    if (!Array.isArray(s.questions) || s.questions.length !== 3) p.push(`${at}: exactly 3 questions`);
    for (const q of s.questions || []) {
      if (!q.prompt) p.push(`${at}: question ${q.n} needs a prompt`);
      if (!Array.isArray(q.model_answer) || q.model_answer.length < 3) p.push(`${at}: question ${q.n} needs model answer points`);
    }
    if (!Array.isArray(s.sources) || s.sources.length < 1) p.push(`${at}: needs sources`);
  }
  for (const c of st.circuits || []) for (const id of c.scenario_ids) if (!ids.has(id)) p.push(`circuit ${c.id}: unknown scenario ${id}`);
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

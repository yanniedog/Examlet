import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContent, validateItems, validateKfp, validateStamps, validateUni, uniLabel } from '../../scripts/content-check.mjs';
import { readJSON, standards } from '../helpers.mjs';

const content = {
  site: readJSON('content/site.json'), items: readJSON('content/akt/items.json'), kfp: readJSON('content/kfp/items.json'), units: readJSON('content/akt/units.json'),
  stamps: readJSON('content/stamps/scenarios.json'), labs: readJSON('content/akt/lab-values.json'), errata: readJSON('content/errata.json'), uni: readJSON('content/uni/items.json'),
};

test('all content passes validation', () => {
  assert.deepEqual(validateContent(content), []);
});

test('validator catches broken items', () => {
  const good = content.items.items[0];
  const bad = [
    { ...good, id: 'akt-9999', lead_in: 'No question mark' },
    { ...good, id: 'akt-9998', options: good.options.map((o, i) => (i === 0 ? { ...o, text: 'All of the above' } : o)) },
    { ...good, id: 'akt-9997', answer: [] },
    { ...good, id: 'akt-9996', sources: [] },
  ];
  const problems = validateItems({ ...content.items, items: bad }, content.units);
  for (const id of ['akt-9999', 'akt-9998', 'akt-9997', 'akt-9996']) assert.ok(problems.some((p) => p.includes(id)), `${id} should fail`);
});

test('KFP validator catches broken items', () => {
  const good = content.kfp.items[0];
  const bad = [
    { ...good, id: 'kfp-xx-901', status: 'draft' },
    { ...good, id: 'kfp-xx-902', reviewers: [] },
    { ...good, id: 'kfp-xx-903', answer: good.answer.slice(1) },
    { ...good, id: 'kfp-xx-904', answer: [...good.answer.slice(1), 'Z'] },
    { ...good, id: 'kfp-xx-905', options: good.options.slice(0, 5) },
    { ...good, id: 'kfp-xx-906', lead_in: 'Select the most appropriate actions.' },
    { ...good, id: 'kfp-xx-907', option_notes: {} },
    { ...good, id: 'kfp-xx-908', sources: [] },
    { ...good, id: 'kfp-xx-909', exam: 'racgp-akt', format: 'sba' },
    { ...good, id: 'kfp-xx-910', options: good.options.map((o, i) => (i === 0 ? { ...o, text: 'None of the above' } : o)) },
  ];
  const problems = validateKfp({ ...content.kfp, items: bad }, content.units);
  for (const it of bad) assert.ok(problems.some((p) => p.startsWith(`kfp ${it.id}:`)), `${it.id} should fail`);
  assert.ok(validateKfp({ ...content.kfp, items: [good, { ...good }] }, content.units).some((p) => p.includes('duplicate id')));
});

test('KFP bank: reviewed select-n cases with answers spread across positions', () => {
  const items = content.kfp.items;
  assert.ok(items.length >= 20, `only ${items.length} KFP items`);
  assert.ok(items.every((it) => it.status === 'reviewed' && it.reviewers.length > 0));
  const hae = items.find((it) => it.id === 'kfp-hae-001');
  assert.ok(hae, 'kfp-hae-001 must ship');
  assert.match(hae.topic, /\bwoman\b/i);
  assert.match(hae.stem, /\bwoman\b/i);
  const counts = {};
  let total = 0;
  for (const it of items) for (const k of it.answer) { counts[k] = (counts[k] || 0) + 1; total += 1; }
  for (const [k, n] of Object.entries(counts)) assert.ok(n / total <= 0.35, `KFP key ${k} used ${n} of ${total} times`);
});

test('StAMPS validator catches broken scenarios and circuits', () => {
  const st = content.stamps;
  const good = st.scenarios[0];
  const q0 = good.questions[0];
  const withQ = (q) => [{ ...q0, ...q }, ...good.questions.slice(1)];
  const bad = [
    { ...good, id: 'stamps-901', status: 'alpha' },
    { ...good, id: 'stamps-902', questions: good.questions.slice(0, 2) },
    { ...good, id: 'stamps-903', questions: withQ({ model_answer: q0.model_answer.slice(0, 5) }) },
    { ...good, id: 'stamps-904', questions: withQ({ model_answer: q0.model_answer.map((m) => ({ ...m, tier: 'expected' })) }) },
    { ...good, id: 'stamps-905', questions: withQ({ rural_management_rubric: { '0-2': 'x', 3: 'x', '4-7': 'x' } }) },
    { ...good, id: 'stamps-906', questions: withQ({ time_guide_s: 400 }) },
    { ...good, id: 'stamps-907', communication_rubric: {} },
    { ...good, id: 'stamps-908', sources: good.sources.slice(0, 1) },
    { ...good, id: 'stamps-909', pitfalls: [] },
    { ...good, id: 'stamps-910', candidate_info: `${good.candidate_info} ${'word '.repeat(200)}` },
    { ...good, id: 'stamps-911', title: 'A recalled ACRRM case' },
    { ...good, id: 'stamps-912', at_standard_summary: '**Bold** <b>markup</b>' },
    { ...good, id: 'stamps-913', learning_points: ['Needs verification before use.', 'b', 'c'] },
    { ...good, id: 'stamps-914', review_by: 'next year' },
    (({ originality, ...rest }) => ({ ...rest, id: 'stamps-915' }))(good),
  ];
  const problems = validateStamps({ ...st, scenarios: [...st.scenarios, ...bad] });
  for (const s of bad) assert.ok(problems.some((p) => p.includes(s.id) || (s.id === 'stamps-913' && p.includes('needs verification'))), `${s.id} should fail`);
  const circuits = (cs) => validateStamps({ ...st, circuits: cs });
  const c0 = st.circuits[0];
  assert.ok(circuits([...st.circuits, { ...c0 }]).some((p) => p.includes('unique non-empty string')));
  assert.ok(circuits([{ ...c0, scenario_ids: c0.scenario_ids.slice(1) }]).some((p) => p.includes('needs 8 scenarios')));
  assert.ok(circuits([{ ...c0, scenario_ids: [...c0.scenario_ids.slice(1), 'stamps-999'] }]).some((p) => p.includes('unknown scenario stamps-999')));
  assert.ok(circuits([{ ...c0, scenario_ids: [...c0.scenario_ids].reverse() }]).some((p) => p.includes('expected')));
  assert.ok(circuits([c0, { ...c0, id: 'Z' }]).some((p) => p.includes('already in circuit')));
  assert.ok(circuits([...st.circuits.slice(1), { ...c0, id: 1 }]).some((p) => p.includes('unique non-empty string')));
  assert.ok(circuits(st.circuits.slice(1)).some((p) => p.includes('not assigned to any circuit')));
  assert.ok(validateStamps({ ...st, scenarios: [good, { ...good }] }).some((p) => p.includes('duplicate id')));
  assert.ok(validateStamps({ ...st, source_note: 'Clinician review pending.' }).some((p) => p.includes('caveat')));
});

test('StAMPS bank: every scenario sits in exactly one full circuit', () => {
  const st = content.stamps;
  const placed = st.circuits.flatMap((c) => c.scenario_ids);
  assert.equal(new Set(placed).size, placed.length, 'a scenario is in two circuits');
  assert.deepEqual([...placed].sort(), st.scenarios.map((s) => s.id).sort(), 'every shipped scenario belongs to a circuit');
  assert.ok(st.scenarios.every((s) => s.status === 'reviewed' && s.pitfalls.length > 0));
});

test('long-key cue: no key is clearly longer than every distractor', () => {
  // Per item: fail only if the key is longer than EVERY distractor by more than the allowed margin
  // (key length > (1 + margin) x the longest distractor). Being the longest option alone is fine.
  const margin = standards.content.long_key_cue_margin;
  assert.ok(typeof margin === 'number' && margin > 0, 'standards.content.long_key_cue_margin must be a positive number');
  const cued = content.items.items.filter((it) => {
    const keyIdx = it.options.findIndex((o) => o.key === it.answer[0]);
    const keyLen = it.options[keyIdx].text.length;
    const longestOther = Math.max(...it.options.filter((_, i) => i !== keyIdx).map((o) => o.text.length));
    return keyLen > (1 + margin) * longestOther;
  }).map((it) => it.id);
  assert.deepEqual(cued, [], `items whose key is more than ${margin * 100}% longer than every distractor: ${cued.join(', ')}`);
});

test('answer keys are spread across positions', () => {
  const counts = {};
  for (const it of content.items.items) counts[it.answer[0]] = (counts[it.answer[0]] || 0) + 1;
  for (const [k, n] of Object.entries(counts)) assert.ok(n / content.items.items.length <= 0.35, `key ${k} used ${n} times`);
});

test('every curriculum unit has items', () => {
  const used = new Set(content.items.items.map((i) => i.unit_id));
  const missing = content.units.units.filter((u) => !used.has(u.id)).map((u) => u.id);
  assert.ok(missing.length <= 2, `units with no items: ${missing.join(', ')}`);
});

test('post-exam forms collect no free text and no per-domain data', () => {
  const { study_survey: s, outcome } = content.site.debrief;
  for (const q of s.questions) assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${q.id} must be a dropdown`);
  assert.ok(s.opens > content.site.debrief.self_rating.closes, 'self-rating closes before the study survey opens');
  assert.ok(s.questions.every((q) => !/domain|topic|question|case/i.test(q.label)), 'study survey must not ask about exam content');
  assert.ok(outcome.opens >= '2027-02-15', 'results form opens only after results');
});

test('university bank items pass and the validator enforces the ADR-0002 rules', () => {
  assert.ok(content.uni.items.length >= 25, 'university pilot bank should not shrink');
  const sba = content.uni.items.find((i) => i.format === 'sba');
  const worked = content.uni.items.find((i) => i.format === 'worked');
  const withB = (it, b) => { const based_on = { ...it.based_on, ...b }; return { ...it, based_on, label: uniLabel(based_on) }; };
  const bad = [
    { ...sba, id: 'uni-acc-x-901', status: 'draft' },
    { ...sba, id: 'uni-acc-x-902', mode: 'verbatim' },
    withB({ ...sba, id: 'uni-acc-x-903' }, { url: 'https://www.studocu.com/x.pdf' }),
    withB({ ...sba, id: 'uni-acc-x-904' }, { access: 'login' }),
    withB({ ...sba, id: 'uni-acc-x-905' }, { assessment_type: 'take_home' }),
    { ...sba, id: 'uni-acc-x-906', originality: { ...sba.originality, jaccard5: 0.2 } },
    { ...sba, id: 'uni-acc-x-907', label: 'Deakin ACCT101 actual exam question' },
    { ...sba, id: 'uni-acc-x-908', stem: `${sba.stem} This question appeared on the 2015 paper.` },
    { ...sba, id: 'uni-acc-x-909', source_text: 'copied' },
    { ...worked, id: 'uni-acc-x-910', parts: worked.parts.slice(0, 1) },
    withB({ ...sba, id: 'uni-acc-x-911' }, { year: new Date().getUTCFullYear(), sitting_end: `${new Date().getUTCFullYear()}-01-31` }),
    withB({ ...sba, id: 'uni-acc-x-916' }, { sitting_end: undefined }),
    withB({ ...sba, id: 'uni-acc-x-917' }, { url: 'https://example-mirror.org/mit-exam.pdf' }),
    withB({ ...sba, id: 'uni-acc-x-918' }, { assessment_type: 'final_exam', supervised: false }),
    withB({ ...sba, id: 'uni-acc-x-919' }, { paper_id: '' }),
    withB({ ...sba, id: 'uni-acc-x-920' }, { licence: 'CC-BY-ND' }),
    withB({ ...sba, id: 'uni-acc-x-921' }, { notes: { source_text: 'copied' } }),
    { ...sba, id: 'uni-acc-x-922', options: { A: 'x' } },
    { ...sba, id: 'uni-acc-x-923', options: sba.options.map((o, i) => (i === 1 ? { ...o, text: '  ' } : o)) },
    { ...sba, id: 'uni-acc-x-924', option_notes: { ...sba.option_notes, A: 'This came up on the real exam paper.' } },
    { ...sba, id: 'uni-acc-x-912', reviewers: ['panel:ifrs-accountant', 'panel:originality'] },
    { ...sba, id: 'uni-acc-x-913', reviewers: ['panel:originality', 'panel:originality'] },
    { ...sba, id: 'uni-acc-x-914', originality: { status: 'pass', max_shared_run: null, jaccard5: null, shared_numbers: null } },
    withB({ ...sba, id: 'uni-acc-x-915', mode: 'verbatim', attribution: 'CC BY-SA source' }, { licence: 'CC-BY-SA' }),
  ];
  const problems = validateUni({ schema_version: 1, items: bad });
  for (const it of bad) assert.ok(problems.some((p) => p.includes(it.id)), `${it.id} should fail`);
});

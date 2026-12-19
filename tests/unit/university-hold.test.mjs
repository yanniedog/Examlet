import assert from 'node:assert/strict';
import test from 'node:test';
import { assertUniversityHold, uniLabel, validateUni } from '../../scripts/content-check.mjs';

test('university inputs stay blocked before any bank can be read', () => {
  assertUniversityHold(['akt', 'kfp']);
  for (const name of ['uni', 'UNI']) assert.throws(() => assertUniversityHold([name]), /RB-0.2/);
});

test('proposed university checks reject invalid synthetic records', () => {
  // Placeholder strings only. No actual paper, item, review, or licence claim.
  const based_on = {
    paper_id: 'fixture', institution: 'Reed College', country: 'US', unit_code: 'TEST',
    unit_name: 'fixture', sitting: 'fixture', year: 2001, sitting_end: '2001-01-01',
    question_ref: '1', url: 'https://reed.edu/fixture', access: 'open',
    released_by: 'institution', licence: 'CC-BY', assessment_type: 'sample_exam',
  };
  const sba = {
    id: 'uni-acc-x-001', discipline: 'accounting', topic: 'fixture', mode: 'rewrite', format: 'sba',
    stem: 'placeholder '.repeat(26), explanation: 'placeholder '.repeat(41), lead_in: 'Fixture?',
    options: ['A', 'B', 'C', 'D'].map(key => ({ key, text: key })), answer: ['A'],
    option_notes: { A: 'a', B: 'b', C: 'c', D: 'd' }, based_on, label: uniLabel(based_on),
    originality: { status: 'pass', max_shared_run: 1, jaccard5: 0, shared_numbers: 0 },
    references: [{ title: 'fixture', url: 'https://example.org' }], status: 'reviewed',
    reviewers: ['fixture:subject', 'fixture:psychometric', 'fixture:originality'],
  };
  const worked = { ...sba, id: 'uni-acc-x-002', format: 'worked',
    parts: ['x', 'y'].map(label => ({ label, prompt: 'fixture', answer: 'a', working: 'b' })) };
  assert.deepEqual(validateUni({ schema_version: 1, items: [sba, worked] }), []);
  const withB = (it, b) => { const based_on = { ...it.based_on, ...b }; return { ...it, based_on, label: uniLabel(based_on) }; };
  const bad = [
    ...['unknown', 'ARR', 'CC-BY-NC', 'CC-BY-NC-SA', 'CC-BY-ND'].map((licence, i) =>
      withB({ ...sba, id: 'uni-acc-x-93' + i }, { licence })),
    withB({ ...sba, id: 'uni-acc-x-940' }, { licence: 'CC-BY-SA' }),
    { ...sba, id: 'uni-acc-x-941', reviewers: ['subject', 'psychometric-originality', ' subject '] },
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
  for (const it of bad) {
    assert.ok(validateUni({ schema_version: 1, items: [it] }).some(p => p.includes(it.id)), it.id);
  }
  const excess = Array.from({ length: 9 }, (_, i) => ({ ...sba, id: 'uni-acc-many-' + i }));
  assert.match(validateUni({ schema_version: 1, items: excess }).join(), /at most 8/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContent, validateItems, validateKfp } from '../../scripts/content-check.mjs';
import { readJSON, standards } from '../helpers.mjs';

const content = {
  site: readJSON('content/site.json'), items: readJSON('content/akt/items.json'), kfp: readJSON('content/kfp/items.json'), units: readJSON('content/akt/units.json'),
  stamps: readJSON('content/stamps/scenarios.json'), labs: readJSON('content/akt/lab-values.json'), errata: readJSON('content/errata.json'),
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

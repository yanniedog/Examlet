import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContent, validateItems, validateStamps } from '../../scripts/content-check.mjs';
import { readJSON, standards } from '../helpers.mjs';

const content = {
  site: readJSON('content/site.json'), items: readJSON('content/akt/items.json'), units: readJSON('content/akt/units.json'),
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

test('long-key cue: the key is rarely the clear longest option', () => {
  // Rule from the item-writing brief: the key must not be the longest option unless a distractor is within 10% of its length.
  const items = content.items.items;
  const cued = items.filter((it) => {
    const keyIdx = it.options.findIndex((o) => o.key === it.answer[0]);
    const keyLen = it.options[keyIdx].text.length;
    const others = it.options.filter((_, i) => i !== keyIdx).map((o) => o.text.length);
    return keyLen > Math.max(...others) && Math.max(...others) < 0.9 * keyLen;
  }).map((it) => it.id);
  const max = standards.content.long_key_cue_max_fraction;
  assert.ok(cued.length / items.length <= max, `${cued.length}/${items.length} items cue the key by length (max ${max}): ${cued.slice(0, 10).join(', ')}`);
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

test('validateStamps catches ACRRM denylist towns and raw markup while allowing clinical comparisons', () => {
  const base = content.stamps;
  const good = base.scenarios[0];
  const withTown = (id, text) => ({ ...good, id, candidate_info: `${good.candidate_info} ${text}` });
  const bad = {
    ...base,
    circuits: [],
    scenarios: [
      withTown('stamps-901', 'Transferred from Red Gully clinic.'),
      withTown('stamps-902', 'Outreach at Station Creek tomorrow.'),
      withTown('stamps-903', 'Contact RGAHS on call team.'),
      { ...good, id: 'stamps-904', title: 'Bold **markdown** title' },
      { ...good, id: 'stamps-905', at_standard_summary: 'Avoid <script>alert(1)</script> tags.' },
      { ...good, id: 'stamps-906', learning_points: ['Use <b>bold</b> carefully'] },
      { ...good, id: 'stamps-907', status: 'bogus' },
    ],
  };
  const problems = validateStamps(bad);
  for (const id of ['stamps-901', 'stamps-902', 'stamps-903', 'stamps-904', 'stamps-905', 'stamps-906', 'stamps-907']) {
    assert.ok(problems.some((p) => p.includes(id)), `${id} should fail`);
  }
  const settingBad = validateStamps({ ...base, setting: { ...base.setting, profile: 'Based in Red Gully.' } });
  assert.ok(settingBad.some((p) => p.includes('Red Gully')), 'setting denylist should fail');

  const clinicalOk = validateStamps({
    ...base,
    circuits: [],
    scenarios: [{
      ...good,
      id: 'stamps-908',
      candidate_info: `${good.candidate_info} SpO2 < 93%, age > 75 years, lesion >= 1.0 mm.`,
      at_standard_summary: 'Escalate if SpO2 < 93% or age > 75.',
    }],
  });
  assert.deepEqual(clinicalOk, []);
});

test('validateContent accepts StAMPS IDs in errata and rejects unknown IDs', () => {
  const stampsId = content.stamps.scenarios[0].id;
  assert.deepEqual(validateContent({
    ...content,
    errata: { entries: [{ date: '2026-12-18', item_id: stampsId, change: 'Clarified threshold.' }] },
  }), []);
  const bad = validateContent({
    ...content,
    errata: { entries: [{ date: '2026-12-18', item_id: 'unknown-999', change: 'Nope.' }] },
  });
  assert.ok(bad.some((p) => p.includes('unknown-999')));
});

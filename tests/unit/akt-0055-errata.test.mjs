import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url));
const sha = payload => createHash('sha256').update(payload).digest('hex');

test('S1 mild croup erratum is disclosed and the exact reviewed AKT rationale ships', () => {
  const item = JSON.parse(read('../../content/akt/items.json')).items.find(({ id }) => id === 'akt-0055');
  assert.deepEqual(item.answer, ['B']);
  assert.match(item.explanation, /Nebulised adrenaline is not indicated for the mild presentation described here\./);
  assert.doesNotMatch(item.explanation, /moderate to severe croup that persists or worsens/i);
  const receipt = JSON.parse(read('../../content/provenance/ledger.json')).items[item.id];
  const reviewedDigest = '747f34c968191dfb010afbe88f3fe085634987225871b78e226bb5486a4dde9d';
  assert.equal(sha(JSON.stringify(item)), reviewedDigest);
  assert.equal(receipt.contentSha256, reviewedDigest);
  assert.equal(sha(read('../../' + receipt.reviewPath).toString('utf8').replace(/\r\n/g, '\n')), receipt.reviewSha256);
  const errata = JSON.parse(read('../../content/errata.json')).entries;
  assert(errata.some(entry => entry.item_id === item.id && /correct answer is unchanged/.test(entry.change)));
});

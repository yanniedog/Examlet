import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { validateProgramGuides } from '../../scripts/program-guide-check.mjs';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const guides = JSON.parse(read('content/program-guides.json')).programs;
const guide = guides.find(({ id }) => id === 'usmle');
const ledger = JSON.parse(read('content/provenance/ledger.json')).programGuides;

test('the exact released guide, scope ADR and content review agree', () => {
  assert.doesNotThrow(() => validateProgramGuides(guides, ledger, read));
});

test('a proposed scope ADR cannot release the actual guide', () => {
  const readProposal = (path) => path === 'docs/decisions/ADR-0013-usmle-study-guide.md'
    ? read(path).replace(/^status: accepted$/m, 'status: proposed') : read(path);
  assert.throws(() => validateProgramGuides([guide], ledger, readProposal), /scope decision is not accepted/);
});

test('a copy edit invalidates the actual guide digest', () => {
  const changed = { ...guide, summary: guide.description };
  assert.notEqual(changed.summary, guide.summary);
  assert.throws(() => validateProgramGuides([changed], ledger, read), /stale provenance/);
});

test('the official URL for a different Step cannot be substituted', () => {
  const step2 = guide.stages.find(({ id }) => id === 'step-2-ck');
  const stages = guide.stages.map((stage) => stage.id === 'step-1'
    ? { ...stage, samples: step2.samples } : stage);
  assert.throws(() => validateProgramGuides([{ ...guide, stages }], ledger, read), /invalid official Step source/);
});

test('the same programme ID cannot generate multiple versions of the route', () => {
  assert.throws(() => validateProgramGuides([guide, guide], ledger, read), /Duplicate program guide ID/);
});

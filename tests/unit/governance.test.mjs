// The PR governance check (scripts/governance/check-pr.mjs) on planted good and bad PRs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluate, globToRegExp, frontMatter } from '../../scripts/governance/check-pr.mjs';

const trust = JSON.parse(readFileSync(new URL('../../docs/governance/trust.json', import.meta.url), 'utf8'));
const roadmap = readFileSync(new URL('../../docs/ROADMAP.md', import.meta.url), 'utf8');
const body = 'Agent: claude/opus-5.5\nRoadmap: P0.3\n';
const log = { filename: 'docs/PROGRESS_LOG.md', status: 'modified', deletions: 0, patch: '@@ -1 +1,2 @@\n+- 2026-12-19 Claude [P0.3]: x' };
const bank = (n, tweak = {}) => JSON.stringify({ items: Array.from({ length: n }, (_, i) => ({ id: `akt-${i}`, stem: tweak[i] || `s${i}` })) });
const run = (over) => evaluate({ body, branch: 'claude/x', author: 'claude-bot', files: [log], trust, roadmap, head: {}, base: {}, ...over });
const adr = (paths, extra = '', review = '| EC | approve |\n| RT | approve |\n') => `---\nid: ADR-0099\nstatus: accepted\nproposer: claude/x\npaths: [${paths.join(', ')}]\n${extra}---\n${review}`;

test('globs', () => {
  assert.ok(globToRegExp('.github/**').test('.github/workflows/ci.yml'));
  assert.ok(globToRegExp('src/css/tokens.css').test('src/css/tokens.css'));
  assert.ok(!globToRegExp('src/worker/**').test('src/js/core.js'));
  assert.deepEqual(frontMatter(adr(['a/**', 'b'])).paths, ['a/**', 'b']);
});

test('a plain UI PR passes and may auto-merge', () => {
  const r = run({ files: [log, { filename: 'src/js/practice.js', status: 'modified', deletions: 3 }] });
  assert.deepEqual(r.errors, []);
  assert.equal(r.autoMergeOk, true);
});

test('missing Agent or Roadmap fails; unknown roadmap id fails', () => {
  assert.ok(run({ body: 'Roadmap: P0.3' }).errors.some((e) => e.startsWith('RB-1.4')));
  assert.ok(run({ body: 'Agent: claude/x' }).errors.some((e) => e.startsWith('RB-0.9')));
  assert.ok(run({ body: 'Agent: claude/x\nRoadmap: P9.99' }).errors.some((e) => e.includes('P9.99')));
  assert.deepEqual(run({ body: 'Agent: claude/x\nRoadmap: M' }).errors, []);
});

test('a branch prefix that disagrees with Agent fails; antigravity never auto-merges', () => {
  assert.ok(run({ branch: 'codex/x' }).errors.some((e) => e.startsWith('RB-1.4')));
  const r = run({ branch: 'antigravity/x', body: 'Agent: antigravity/gemini\nRoadmap: P0.3' });
  assert.deepEqual(r.errors, []);
  assert.equal(r.autoMergeOk, false);
});

test('protected paths need a covering accepted ADR, and never auto-merge', () => {
  const f = { filename: 'tests/standards.json', status: 'modified', deletions: 1 };
  assert.ok(run({ files: [log, f] }).errors.some((e) => e.includes('tests/standards.json')));
  const a = 'docs/decisions/ADR-0099-x.md';
  const ok = run({ files: [log, f, { filename: a, status: 'added', deletions: 0 }], head: { [a]: adr(['tests/standards.json']) } });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.autoMergeOk, false);
  const proposed = run({ files: [log, f, { filename: a, status: 'added', deletions: 0 }], head: { [a]: adr(['tests/standards.json']).replace('accepted', 'proposed') } });
  assert.ok(proposed.errors.length > 0);
});

test('jay_required ADRs need a Jay-approved line', () => {
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: 'wrangler.toml', status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const head = { [a]: adr(['wrangler.toml'], 'jay_required: true\n') };
  assert.ok(run({ files, head }).errors.some((e) => e.startsWith('RB-9.3')));
  assert.deepEqual(run({ files, head, body: `${body}Jay-approved: "yes do it" (19 Dec)\n` }).errors, []);
});

test('tests may grow but not shrink', () => {
  assert.deepEqual(run({ files: [log, { filename: 'tests/e2e/flows.spec.mjs', status: 'modified', deletions: 0, patch: '@@\n+test(1)' }] }).errors, []);
  assert.ok(run({ files: [log, { filename: 'tests/e2e/flows.spec.mjs', status: 'modified', deletions: 2 }] }).errors.some((e) => e.startsWith('RB-0.6')));
});

test('content: removals, floor, the 25-item cap and the Review section', () => {
  const p = 'content/akt/items.json';
  const files = [log, { filename: p, status: 'modified', deletions: 1 }];
  const base = { [p]: bank(140) };
  assert.ok(run({ files, base, head: { [p]: bank(139) } }).errors.some((e) => e.includes('removes 1')));
  const big = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, 'new']));
  assert.ok(run({ files, base, head: { [p]: bank(140, big) }, body: `${body}## Review\n` }).errors.some((e) => e.includes('limit is 25')));
  assert.ok(run({ files, base, head: { [p]: bank(141) } }).errors.some((e) => e.includes('## Review')));
  assert.ok(run({ files, base, head: { [p]: bank(141) }, body: `${body}## Review\n` }).errors.some((e) => e.startsWith('RB-5.6')));
  assert.ok(run({ files, base, head: { [p]: bank(141) }, body: `${body}## Review\nakt-1: pass https://x.org\n` }).errors.some((e) => e.includes('akt-140')));
  assert.deepEqual(run({ files, base, head: { [p]: bank(141) }, body: `${body}## Review\nakt-140: pass, sources https://www.racgp.org.au/x\n` }).errors, []);
});

test('progress log line is required, except for Jay', () => {
  assert.ok(run({ files: [] }).errors.some((e) => e.startsWith('RB-1.8')));
  assert.ok(run({ files: [{ ...log, patch: '@@\n-old line' }] }).errors.some((e) => e.startsWith('RB-1.8')));
  assert.deepEqual(run({ files: [], branch: 'jay/x', author: 'yanniedog', body: '' }).errors.filter((e) => !e.startsWith('RB-0.9')), []);
});

test('rulebook edits must raise its version', () => {
  const p = 'docs/RULEBOOK.md';
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: p, status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const head = { [a]: adr([p]), [p]: 'Version: 1.0.0\n' };
  assert.ok(run({ files, head, base: { [p]: 'Version: 1.0.0\n' } }).errors.some((e) => e.startsWith('RB-9.1')));
  assert.deepEqual(run({ files, head: { ...head, [p]: 'Version: 1.1.0\n' }, base: { [p]: 'Version: 1.0.0\n' } }).errors, []);
});

test('a jay/ branch from anyone but Jay is refused', () => {
  const r = run({ files: [], branch: 'jay/x', author: 'someone' });
  assert.ok(r.errors.some((e) => e.includes('jay/')));
  assert.equal(r.autoMergeOk, false);
});

test('Agent tool must equal the branch prefix exactly', () => {
  assert.ok(run({ body: 'Agent: claude-impostor/x\nRoadmap: P0.3' }).errors.some((e) => e.startsWith('RB-1.4')));
});

test('Roadmap names exactly one item, bold or not', () => {
  assert.ok(run({ body: 'Agent: claude/x\nRoadmap: P0.3, P0.4' }).errors.some((e) => e.startsWith('RB-0.9')));
  assert.deepEqual(run({ roadmap: '- P1.1 Design spec' , body: 'Agent: claude/x\nRoadmap: P1.1' }).errors, []);
  assert.ok(run({ roadmap: '- P1.10 x', body: 'Agent: claude/x\nRoadmap: P1.1' }).errors.some((e) => e.startsWith('RB-0.9')));
});

test('an empty Jay-approved line does not borrow the next line', () => {
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: 'wrangler.toml', status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const r = run({ files, head: { [a]: adr(['wrangler.toml']) }, body: `${body}Jay-approved:\n## What\n` });
  assert.ok(r.errors.some((e) => e.startsWith('RB-9.3')));
});

test('an accepted ADR needs two approvals and no reject', () => {
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: 'src/css/tokens.css', status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  assert.ok(run({ files, head: { [a]: adr(['src/css/tokens.css'], '', '| EC | approve |\n') } }).errors.some((e) => e.startsWith('RB-9.2')));
  assert.ok(run({ files, head: { [a]: adr(['src/css/tokens.css'], '', '| EC | approve |\n| RT | approve |\n| DS | reject |\n') } }).errors.some((e) => e.startsWith('RB-9.2')));
  assert.deepEqual(run({ files, head: { [a]: adr(['src/css/tokens.css']) } }).errors, []);
});

test('an ADR covering one bank does not lift the cap on another', () => {
  const akt = 'content/akt/items.json'; const kfp = 'content/kfp/items.json'; const a = 'docs/decisions/ADR-0099-x.md';
  const kbank = (n, t = '') => JSON.stringify({ items: Array.from({ length: n }, (_, i) => ({ id: `kfp-${i}`, s: t })) });
  const big = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, 'new']));
  const files = [log, { filename: akt, status: 'modified', deletions: 1 }, { filename: kfp, status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const r = run({ files, base: { [akt]: bank(140), [kfp]: kbank(36) }, head: { [akt]: bank(140, big), [kfp]: kbank(36, 'x'), [a]: adr([kfp]) }, body: `${body}Jay-approved: "ok"\n## Review\nall pass https://x.org\n` });
  assert.ok(r.errors.some((e) => e.includes('limit is 25')));
});

test('renamed, skipped or deleted tests fail', () => {
  assert.ok(run({ files: [log, { filename: 'tests/unit/content.disabled.mjs', previous_filename: 'tests/unit/content.test.mjs', status: 'renamed', deletions: 0 }] }).errors.some((e) => e.startsWith('RB-0.6')));
  assert.ok(run({ files: [log, { filename: 'old.mjs', previous_filename: 'tests/unit/x.test.mjs', status: 'renamed', deletions: 0 }] }).errors.some((e) => e.startsWith('RB-0.6')));
  assert.ok(run({ files: [log, { filename: 'tests/unit/x.test.mjs', status: 'modified', deletions: 0, patch: "@@\n+test.skip('x', () => {});" }] }).errors.some((e) => e.includes('skipped')));
  assert.deepEqual(run({ files: [log, { filename: 'tests/unit/x.test.mjs', status: 'modified', deletions: 0, patch: "@@\n+test('x', () => {});" }] }).errors, []);
});

test('Antigravity may not touch protected paths or banks even with an ADR', () => {
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: 'src/css/tokens.css', status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const r = run({ branch: 'antigravity/x', body: 'Agent: antigravity/gemini\nRoadmap: P0.3', files, head: { [a]: adr(['src/css/tokens.css']) } });
  assert.ok(r.errors.some((e) => e.startsWith('RB-1.16')));
});

test('Jay approval is derived from the paths, not only the ADR flag', () => {
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: 'docs/governance/trust.json', status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  assert.ok(run({ files, head: { [a]: adr(['docs/governance/**']) } }).errors.some((e) => e.startsWith('RB-9.3')));
});

test('threshold changes need an ADR naming the key and the baseline', () => {
  const p = 'tests/standards.json'; const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: p, status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const base = { [p]: '{"minItems": 100}' }; const headP = '{"minItems": 120}';
  assert.ok(run({ files, base, head: { [p]: headP, [a]: adr([p]) } }).errors.some((e) => e.startsWith('RB-1.7')));
  assert.deepEqual(run({ files, base, head: { [p]: headP, [a]: adr([p]) + 'minItems: measured baseline 138.\n' } }).errors, []);
});

test('an incomplete file list fails', () => {
  assert.ok(run({ complete: false }).errors.some((e) => e.includes('more files')));
});

test('approvals must come from two distinct reviewers other than the proposer', () => {
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: 'src/css/tokens.css', status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  assert.ok(run({ files, head: { [a]: adr(['src/css/tokens.css'], '', '| claude/x | approve |\n| claude/x | approve |\n') } }).errors.some((e) => e.startsWith('RB-9.2')));
  assert.ok(run({ files, head: { [a]: adr(['src/css/tokens.css'], '', '| EC | approve |\n| EC | approve |\n') } }).errors.some((e) => e.startsWith('RB-9.2')));
});

test('an ADR that lifts the total cap needs Jay and blocks auto-merge', () => {
  const akt = 'content/akt/items.json'; const kfp = 'content/kfp/items.json'; const a = 'docs/decisions/ADR-0099-x.md';
  const kbank = (n, t = '') => JSON.stringify({ items: Array.from({ length: n }, (_, i) => ({ id: `kfp-${i}`, s: i < 20 ? t : '' })) });
  const twenty = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, 'new']));
  const files = [log, { filename: akt, status: 'modified', deletions: 1 }, { filename: kfp, status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const ids = [...Array.from({ length: 20 }, (_, i) => `akt-${i}`), ...Array.from({ length: 20 }, (_, i) => `kfp-${i}`)].join(' ');
  const r = run({ files, base: { [akt]: bank(140), [kfp]: kbank(36) }, head: { [akt]: bank(140, twenty), [kfp]: kbank(36, 'x'), [a]: adr([akt]) }, body: `${body}## Review\n${ids} pass https://x.org\n` });
  assert.ok(r.errors.some((e) => e.startsWith('RB-9.3')));
  assert.equal(r.autoMergeOk, false);
});

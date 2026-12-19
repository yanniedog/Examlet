// The PR governance check (scripts/governance/check-pr.mjs) on planted good and bad PRs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluate, globToRegExp, frontMatter } from '../../scripts/governance/check-pr.mjs';

const trust = JSON.parse(readFileSync(new URL('../../docs/governance/trust.json', import.meta.url), 'utf8'));
const roadmap = readFileSync(new URL('../../docs/ROADMAP.md', import.meta.url), 'utf8');
const body = 'Agent: claude/opus-5.5\nRoadmap: P0.3\n';
const log = { filename: 'docs/PROGRESS_LOG.md', status: 'modified', deletions: 0 };
const bank = (n, tweak = {}) => JSON.stringify({ items: Array.from({ length: n }, (_, i) => ({ id: `akt-${i}`, stem: tweak[i] || `s${i}` })) });
const run = (over) => evaluate({ body, branch: 'claude/x', files: [log], trust, roadmap, head: {}, base: {}, ...over });
const adr = (paths, extra = '') => `---\nid: ADR-0099\nstatus: accepted\nproposer: codex/test\npaths: [${paths.join(', ')}]\n${extra || 'jay_required: false\n'}---\n## Review\n| A | EC | approve | Yes |\n| B | RT | approve | Yes |\n`;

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
  assert.deepEqual(run({ files: [log, { filename: 'tests/e2e/flows.spec.mjs', status: 'modified', deletions: 0 }] }).errors, []);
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
  assert.deepEqual(run({ files, base, head: { [p]: bank(141) }, body: `${body}## Review\nakt-140: pass\n` }).errors, []);
});

test('progress log line is required, except for Jay', () => {
  assert.ok(run({ files: [] }).errors.some((e) => e.startsWith('RB-1.8')));
  assert.deepEqual(run({ files: [], branch: 'jay/x', isOwner: true, body: 'Agent: jay/owner\nRoadmap: M' }).errors.filter((e) => !e.startsWith('RB-0.9')), []);
});

test('rulebook edits must raise its version', () => {
  const p = 'docs/RULEBOOK.md';
  const a = 'docs/decisions/ADR-0099-x.md';
  const files = [log, { filename: p, status: 'modified', deletions: 1 }, { filename: a, status: 'added', deletions: 0 }];
  const head = { [a]: adr([p]), [p]: 'Version: 1.0.0\n' };
  assert.ok(run({ files, head, base: { [p]: 'Version: 1.0.0\n' } }).errors.some((e) => e.startsWith('RB-9.1')));
  assert.deepEqual(run({ files, head: { ...head, [p]: 'Version: 1.1.0\n' }, base: { [p]: 'Version: 1.0.0\n' } }).errors, []);
});

test('accepted decisions require two distinct, independent approvals and no rejection', () => {
  const a = 'docs/decisions/ADR-0099-x.md';
  const valid = adr(['wrangler.toml']);
  const files = [log, { filename: a, status: 'added' }, { filename: 'wrangler.toml', status: 'modified' }];
  for (const md of [valid.split('## Review')[0], valid.replace('| B |', '| A |'),
    valid.replace('| B |', '| codex/test |'), valid + '| C | DS | reject | No |\n']) {
    const result = run({ files, head: { [a]: md } });
    assert.ok(result.errors.some((e) => e.startsWith('RB-9.2')));
    assert.ok(result.errors.some((e) => e.includes('wrangler.toml')));
  }
});

test('one roadmap item, complete header fields, exact tool and owner identity', () => {
  for (const bad of ['Agent:\nRoadmap: M', 'Agent: claudex/a\nRoadmap: M', 'hello\n' + body,
    body + 'Roadmap: M', body.trim() + ' P0.2']) assert.ok(run({ body: bad }).errors.length);
  assert.deepEqual(run({ body: 'Agent: claude/test\nRoadmap: P1.1' }).errors, []);
  assert.equal(run({ branch: 'jay/x', body: 'Agent: jay/owner\nRoadmap: M' }).autoMergeOk, false);
});

test('renames cannot drop tests, and probation branches cannot touch banks', () => {
  assert.ok(run({ files: [log, { filename: 'old.txt', previous_filename: 'tests/unit/foo.mjs', status: 'renamed' }] })
    .errors.some((e) => e.startsWith('RB-0.6')));
  assert.ok(run({ files: [log, { filename: 'content/akt/items.json' }], branch: 'antigravity/x' })
    .errors.some((e) => e.startsWith('RB-1.16')));
});

test('an exception for a different bank does not waive the cap', () => {
  const a = 'docs/decisions/ADR-0099-x.md', p = 'content/akt/items.json', q = 'content/kfp/items.json';
  const files = [log, ...[a, p, q].map((filename) => ({ filename, status: 'modified' }))];
  const base = { [p]: bank(138), [q]: bank(36) };
  const head = { [a]: adr([q]), [p]: bank(164), [q]: bank(37) };
  assert.ok(run({ files, base, head }).errors.some((e) => e.includes('limit is 25')));
});

test('PR file listings must be complete and belong to the same revision', async () => {
  const { checkSnapshot } = await import('../../scripts/governance/check-pr.mjs');
  const pr = { state: 'open', head: { sha: 'x' }, base: { sha: 'b' }, changed_files: 1 };
  checkSnapshot(pr, pr, [log]);
  assert.throws(() => checkSnapshot(pr, { ...pr, head: { sha: 'different' } }, [log]));
  assert.throws(() => checkSnapshot(pr, { ...pr, body: 'edited' }, [log]));
  assert.throws(() => checkSnapshot(pr, pr, []));
});

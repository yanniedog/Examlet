import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJSON, ROOT } from '../helpers.mjs';
import { exceedsLineLimit, frontMatter, hasTestControl, matchesAny, reviewed } from '../../scripts/governance/check-pr.mjs';

const policy = readJSON('docs/governance/proposed-policy.json');

test('the review diagnostic flags Node context controls inside hooks', (t) => {
  // Inspect API names without invoking a control or skipping this test.
  for (const method of [t.skip, t.todo]) {
    assert.ok(hasTestControl('t.' + method.name + '()'));
    assert.ok(hasTestControl(method.name + ':'));
    assert.ok(hasTestControl(JSON.stringify(method.name) + ':'));
  }
  assert.equal(hasTestControl('t.' + t.diagnostic.name + '()'), false);
});

test('the account retry ADR records independent committee approvals', () => {
  const record = readFileSync(join(ROOT, 'docs/decisions/ADR-0012-account-retry.md'), 'utf8');
  assert.equal(reviewed(record, frontMatter(record)), true);
});

test('the manual review decision records explicit review verdicts', () => {
  const record = readFileSync(join(ROOT, 'docs/decisions/ADR-0011-coderabbit-advisory.md'), 'utf8');
  assert.equal(reviewed(record, frontMatter(record)), true);
});

test('governance protects its own files, CI, deployment and thresholds', () => {
  const paths = ['.coderabbit.yaml', 'docs/governance/proposed-policy.json', 'scripts/governance/check-pr.mjs',
    'tests/standards.json', 'tests/unit/governance.test.mjs', 'scripts/content-check.mjs', 'wrangler.toml',
    'package.json', 'package-lock.json', ...policy.jay_paths.filter(p => !p.includes('*'))];
  for (const file of readdirSync(join(ROOT, 'tests/unit'))) {
    if (/^governance(?:-.*)?\.test\.mjs$/.test(file)) paths.push('tests/unit/' + file);
  }
  for (const dir of ['.github/workflows', 'src/worker', 'migrations', 'content/legal', 'scripts/governance']) {
    for (const file of readdirSync(join(ROOT, dir))) paths.push(dir + '/' + file);
  }
  for (const path of paths) assert.ok(matchesAny(path, policy.protected_paths), path);
});

test('all current unit and browser suites are guarded against removal', () => {
  for (const dir of ['tests/unit', 'tests/e2e']) {
    for (const file of readdirSync(join(ROOT, dir))) {
      assert.ok(matchesAny(dir + '/' + file, policy.no_removed_lines), file);
    }
  }
});

test('the actual banks meet their policy floors and change ceiling remains bounded', () => {
  assert.equal(policy.content_max_changed_per_pr, 25);
  const floors = {
    'content/akt/items.json': 138,
    'content/kfp/items.json': 36,
    'content/stamps/scenarios.json': 24,
  };
  for (const [path, min] of Object.entries(floors)) {
    const { list, floor } = policy.content_banks[path];
    const items = readJSON(path)[list];
    assert.ok(floor >= min && items.length >= floor, path);
    assert.equal(new Set(items.map(item => item.id)).size, items.length, path);
  }
});

test('the offline proposal grants no automatic merging', () => {
  assert.equal(policy.tools.antigravity.tier, 1);
  for (const tool of Object.values(policy.tools)) {
    assert.equal(Object.hasOwn(tool, 'auto_merge'), false);
  }
});

test('an unadopted proposal supplies no accepted decision', () => {
  const record = readFileSync(join(ROOT, 'docs/decisions/ADR-0013-offline-checker.md'), 'utf8');
  const fm = frontMatter(record);
  assert.equal(fm.status, 'proposed');
  assert.equal(reviewed(record, fm), false);
});

test('RB-1.5 line budgets are inclusive and a standard change can exceed probation', () => {
  const rules = readFileSync(join(ROOT, 'docs/RULEBOOK.md'), 'utf8');
  const section = rules.split('**RB-1.5 Size limits**')[1].split('Content PRs:')[0];
  const limits = [...section.matchAll(/T(\d) ([\d,]+)/g)]
    .map(([, tier, limit]) => [Number(tier), Number(limit.replaceAll(',', ''))]);
  assert.equal(limits.length, 3);
  for (const [tier, maximum] of limits) {
    assert.equal(exceedsLineLimit(tier, maximum), false);
    assert.equal(exceedsLineLimit(tier, maximum + 1), true);
  }
  assert.ok(exceedsLineLimit(policy.tools.antigravity.tier, limits.find(([tier]) => tier === 2)[1]));
});

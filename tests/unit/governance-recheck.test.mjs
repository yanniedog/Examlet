import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparisonBase } from '../../scripts/governance/check-pr.mjs';
import { read } from '../helpers.mjs';

test('content comparison uses the common ancestor of pinned refs', async () => {
  const pr = { base: { sha: 'main-tip' }, head: { sha: 'topic-tip' } };
  const ancestor = 'a'.repeat(40);
  assert.equal(await comparisonBase('a/b', pr, async path => {
    assert.equal(path, '/repos/a/b/compare/main-tip...topic-tip?per_page=1');
    return { merge_base_commit: { sha: ancestor } };
  }), ancestor);
  await assert.rejects(comparisonBase('a/b', pr, async () => null), /comparison base/);
});

test('only a fresh snapshot can enable auto-merge and disable failures propagate', async () => {
  const script = read('.github/workflows/governance.yml').split('          script: |')[1];
  const run = new Function('github', 'context', 'core', 'process', 'return (async () => {' + script + '})()');
  const original = { head: { sha: 'h', repo: { full_name: 'a/b' } }, base: { sha: 'b' }, state: 'open', body: 'text', number: 1 };
  const context = { repo: {}, payload: { pull_request: original, repository: { full_name: 'a/b' } } };
  const calls = [];
  const check = (change, fail = false) => run({
    rest: { pulls: { get: async () => ({ data: { ...original, ...change } }) } },
    graphql: async (query, args) => {
      if (fail) throw new Error('disable failed');
      calls.push({ query, args });
    },
  }, context, { setFailed() {} }, { env: { OK: 'true' } });
  for (const change of [{ body: 'edit' }, { draft: true }, { head: { sha: 'other' } }, { base: { sha: 'other' } }]) {
    await check({ ...change, auto_merge: {} });
    assert.match(calls.pop().query, /disablePullRequestAutoMerge/);
  }
  await assert.rejects(check({ draft: true, auto_merge: {} }, true), /disable failed/);
  await check({});
  assert.equal(calls.pop().args.head, 'h');
});

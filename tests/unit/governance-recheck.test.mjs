import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDecision, setAutoMerge } from '../../scripts/governance/auto-merge.cjs';
import { checkSnapshot, comparisonBase } from '../../scripts/governance/check-pr.mjs';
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

const repository = { id: 17, full_name: 'a/b' };
const original = {
  node_id: 'PR_test123', number: 42, state: 'open', draft: false, body: 'text', changed_files: 0,
  head: { sha: 'a'.repeat(40), ref: 'codex/example', repo: repository },
  base: { sha: 'b'.repeat(40), ref: 'main', repo: repository },
};
const context = { repo: { owner: 'a', repo: 'b' }, payload: { pull_request: original, repository } };

function fixture(reads, error) {
  const calls = [];
  const github = {
    rest: { pulls: { get: async args => {
      assert.deepEqual(args, { owner: 'a', repo: 'b', pull_number: 42 });
      assert.ok(reads.length, 'unexpected PR read');
      const change = reads.shift();
      if (change instanceof Error) throw change;
      return { data: { ...original, ...change } };
    } } },
    graphql: async (query, args) => {
      calls.push({ query, args });
      if (error) throw error;
    },
  };
  return { calls, run: allowed => setAutoMerge(github, context, allowed),
    decide: (outcome, output) => applyDecision(github, context, outcome, output) };
}

test('workflow calls the trusted base module directly', () => {
  const workflow = read('.github/workflows/governance.yml');
  assert.ok(workflow.includes('ref: ${{ github.event.pull_request.base.sha }}'));
  assert.ok(workflow.includes("require(process.env.GITHUB_WORKSPACE + '/scripts/governance/auto-merge.cjs')"));
  assert.ok(workflow.includes("await applyDecision(github, context, process.env.CHECK_OUTCOME, process.env.AUTO_MERGE_OK)"));
  assert.ok(workflow.includes('cancel-in-progress: false'));
});

const changes = [
  { body: 'edit' }, { draft: true }, { state: 'closed' }, { node_id: 'another' },
  ...['head', 'base'].flatMap(side => [
    { [side]: { ...original[side], sha: 'c'.repeat(40) } },
    { [side]: { ...original[side], ref: 'renamed' } },
    { [side]: { ...original[side], repo: { ...repository, id: 18 } } },
    { [side]: { ...original[side], repo: { ...repository, full_name: 'another/repo' } } },
  ]),
];

test('stale approvals and denials fail without touching a newer decision', async () => {
  for (const change of changes) {
    assert.throws(() => checkSnapshot(original, { ...original, ...change }, []), /PR changed/);
    for (const allowed of [true, false]) {
      for (const auto_merge of [null, {}]) {
        const { run, calls } = fixture([{ ...change, auto_merge }]);
        await assert.rejects(run(allowed), /PR changed/);
        assert.deepEqual(calls, []);
      }
    }
  }
});

test('enable binds the reviewed head and PR, then reads the metadata again', async () => {
  const reads = [{}, { auto_merge: {} }];
  const { run, calls } = fixture(reads);
  await run(true);
  assert.equal(reads.length, 0);
  assert.equal(calls.length, 1);
  assert.match(calls[0].query, /enablePullRequestAutoMerge\(input: \{ pullRequestId: \$id, expectedHeadOid: \$head, mergeMethod: SQUASH \}\)/);
  assert.deepEqual(calls[0].args, { id: original.node_id, head: original.head.sha });
  for (const change of changes) {
    const stale = fixture([{}, { ...change, auto_merge: {} }]);
    await assert.rejects(stale.run(true), /PR changed/);
    assert.equal(stale.calls.length, 1);
  }
});

test('current denial disables only the reviewed PR and failures propagate', async () => {
  const enabled = { auto_merge: {} };
  const { run, calls } = fixture([enabled, {}]);
  await run(false);
  assert.equal(calls.length, 1);
  assert.match(calls[0].query, /disablePullRequestAutoMerge\(input: \{ pullRequestId: \$id \}\)/);
  assert.deepEqual(calls[0].args, { id: original.node_id });
  await assert.rejects(fixture([enabled], new Error('disable failed')).run(false), /disable failed/);
  await assert.rejects(fixture([{}], new Error('enable failed')).run(true), /enable failed/);
  await assert.rejects(fixture([{}, new Error('read failed')]).run(true), /read failed/);
});

test('incomplete evaluations fail without acting on an existing setting', async () => {
  for (const pair of [['failure', ''], ['failure', 'true'], ['skipped', 'false'],
    ['cancelled', 'false'], ['success', undefined], ['success', 'invalid']]) {
    const reads = [{ auto_merge: {} }];
    const { decide, calls } = fixture(reads);
    await assert.rejects(decide(...pair), /No completed/);
    assert.equal(reads.length, 1);
    assert.deepEqual(calls, []);
  }
  for (const outcome of ['failure', 'success']) {
    const { decide, calls } = fixture([{ auto_merge: {} }, {}]);
    await decide(outcome, 'false');
    assert.equal(calls.length, 1);
    assert.match(calls[0].query, /disablePullRequestAutoMerge/);
  }
});

test('both no-op paths recheck metadata and the final setting', async () => {
  for (const allowed of [true, false]) {
    const current = { auto_merge: allowed ? {} : null };
    const { decide, calls } = fixture([current, { ...current, body: 'new' }]);
    await assert.rejects(decide('success', String(allowed)), /PR changed/);
    assert.deepEqual(calls, []);
    await assert.rejects(fixture([current, { auto_merge: allowed ? null : {} }]).run(allowed), /state changed/);
    await fixture([current, current]).run(allowed);
  }
});

test('stale enable rolls back the bot request only, stale disable never grants permission', async () => {
  for (const login of ['github-actions[bot]', 'human']) {
    const edited = { body: 'new', auto_merge: { enabled_by: { login } } };
    const { decide, calls } = fixture([{}, edited]);
    await assert.rejects(decide('success', 'true'), /PR changed/);
    assert.equal(calls.length, login === 'human' ? 1 : 2);
    if (calls.length === 2) {
      assert.match(calls[1].query, /disablePullRequestAutoMerge/);
      assert.deepEqual(calls[1].args, { id: original.node_id });
    }
  }
  const stale = fixture([{ auto_merge: {} }, { draft: true }]);
  await assert.rejects(stale.run(false), /PR changed/);
  assert.equal(stale.calls.length, 1);
});

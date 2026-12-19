'use strict';

function assertCurrent(event, pr) {
  const sameRef = (a, b) => a.ref === b.ref && a.sha === b.sha &&
    a.repo?.id === b.repo?.id && a.repo?.full_name === b.repo?.full_name;
  if (event.state !== 'open' || pr.state !== 'open' || event.node_id !== pr.node_id ||
      event.number !== pr.number || event.body !== pr.body || event.draft !== pr.draft ||
      !sameRef(event.head, pr.head) || !sameRef(event.base, pr.base)) {
    throw new Error('PR changed during governance review. Run again on the latest revision.');
  }
}

async function applyDecision(github, context, outcome, output) {
  // The checker emits false for both policy errors (failed step) and protected paths
  // (successful step). A failed read or incomplete evaluation emits no decision.
  if (output === 'false' && ['success', 'failure'].includes(outcome)) {
    return setAutoMerge(github, context, false);
  }
  if (output === 'true' && outcome === 'success') return setAutoMerge(github, context, true);
  throw new Error('No completed governance decision. Auto-merge unchanged.');
}

async function setAutoMerge(github, context, allowed) {
  const { pull_request: event, repository } = context.payload;
  if (!event.node_id || !repository.id || ![event.head, event.base].every(side =>
    side.ref && side.sha && side.repo?.id === repository.id && side.repo.full_name === repository.full_name)) {
    throw new Error('Cannot verify the pull request and repository.');
  }
  const read = async () => {
    const { data: pr } = await github.rest.pulls.get({ ...context.repo, pull_number: event.number });
    return pr;
  };

  // A superseded run must fail without undoing a newer decision, even when denied.
  const pr = await read();
  assertCurrent(event, pr);
  const disable = () => github.graphql(`mutation($id: ID!) {
    disablePullRequestAutoMerge(input: { pullRequestId: $id }) { clientMutationId }
  }`, { id: pr.node_id });
  const desired = allowed && pr.draft === false;
  const enabling = desired && !pr.auto_merge;
  if (!desired && pr.auto_merge) {
    await disable();
  } else if (enabling) {
    await github.graphql(`mutation($id: ID!, $head: GitObjectID!) {
      enablePullRequestAutoMerge(input: { pullRequestId: $id, expectedHeadOid: $head, mergeMethod: SQUASH }) { clientMutationId }
    }`, { id: pr.node_id, head: pr.head.sha });
  }

  // Keep the required check pending through verification even on a no-op.
  const latest = await read();
  try {
    assertCurrent(event, latest);
  } catch (error) {
    // Runs for this PR are serialised. Withdraw our stale bot enable, never a human's
    // request. A stale disable cannot safely grant approval under changed metadata.
    if (enabling && latest.state === 'open' && latest.node_id === pr.node_id &&
        latest.auto_merge?.enabled_by?.login === 'github-actions[bot]') await disable();
    throw error;
  }
  if (Boolean(latest.auto_merge) !== desired) throw new Error('Auto-merge state changed during governance review.');
}

module.exports = { assertCurrent, setAutoMerge, applyDecision };

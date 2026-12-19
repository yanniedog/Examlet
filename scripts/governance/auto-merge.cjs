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

async function setAutoMerge(github, context, allowed) {
  const { pull_request: event, repository } = context.payload;
  const readCurrent = async () => {
    const { data: pr } = await github.rest.pulls.get({ ...context.repo, pull_number: event.number });
    assertCurrent(event, pr);
    if (!pr.node_id || !repository.id || ![pr.head, pr.base].every(side =>
      side.ref && side.sha && side.repo?.id === repository.id && side.repo.full_name === repository.full_name)) {
      throw new Error('Cannot verify the pull request and repository.');
    }
    return pr;
  };

  // A superseded run must fail without undoing a newer decision, even when denied.
  const pr = await readCurrent();
  if (!allowed || pr.draft !== false) {
    if (pr.auto_merge) {
      await github.graphql(`mutation($id: ID!) {
        disablePullRequestAutoMerge(input: { pullRequestId: $id }) { clientMutationId }
      }`, { id: pr.node_id });
    }
  } else if (!pr.auto_merge) {
    await github.graphql(`mutation($id: ID!, $head: GitObjectID!) {
      enablePullRequestAutoMerge(input: { pullRequestId: $id, expectedHeadOid: $head, mergeMethod: SQUASH }) { clientMutationId }
    }`, { id: pr.node_id, head: pr.head.sha });
    // GitHub pins only the head atomically. Keep the required job pending through this read.
    await readCurrent();
  }
}

module.exports = { assertCurrent, setAutoMerge };

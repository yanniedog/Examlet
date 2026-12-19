---
id: ADR-0004
title: Bind the governance decision to the inspected PR
status: accepted
date: 2026-12-19
proposer: codex/gpt-6
roadmap: P0.1a
paths: [scripts/governance/check-pr.mjs, scripts/governance/auto-merge.cjs, .github/workflows/governance.yml, tests/unit/governance-recheck.test.mjs]
jay_required: false
---

## Context
#27 compares bank changes with the moving base tip. The final action can also act on stale review data and suppress a failed disable request.

## Decision
Compare changed files with the common ancestor of pinned revisions. Check current PR metadata immediately before mutation, require the expected head and propagate failures. Retain the current trust policy.

## Alternatives considered
Comparing with the current base attributes unrelated changes to a contributor. Logging a warning leaves the governance signal green on a failed operation.

## Consequences
The check requires an additional comparison request. Body and draft edits still depend on event rechecks since only the head can be pinned atomically. No workflow activation or release is authorized.

## Review
| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Codex ec_recheck | EC | approve | Isolate the author’s changes and recheck state. Body and draft changes still require event handling. |
| Codex rt_recheck | RT | approve | Common ancestor comparison, head pinning and failed-disable propagation address the review findings. |

## Amendment for #51
Load the auto-merge module from the trusted base checkout. Compare both refs, repository identities, commit IDs, PR identity, state, draft and body before acting on either decision. Fail a stale run without mutating the newer PR. After enabling, read the metadata again before allowing the job to pass. A change during enablement fails the check and leaves reconciliation to the current event. This depends on requiring governance before merge. The extra read cannot make metadata edits atomic. Test the module directly, including the mutation inputs, variables and error paths. Replace the earlier test that required stale runs to disable auto-merge because that could undo a newer approval.

Independent design review before implementation, scores out of five.

| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Codex device_ec | EC | approve | Committee scores in template order 4/3/5/3/4/5/5/5/4. |
| Codex device_rt | RT | approve | Containment 5, engineering 4, privacy and cost 5. Keep event rechecks for metadata edits. |

## Operational limits from #58
Load the module by absolute workspace path. A missing decision fails without authorising a mutation. Serialise this workflow per PR through a final read on every path. If metadata changes during an enable, withdraw the request only when the same open PR still shows the Actions bot as its author. Never re-enable after a stale disable because changed metadata needs a new decision.

The bot identity cannot distinguish other workflows using the same account. Keep one writer and require the governance check. GitHub has no atomic metadata condition for these mutations. A manual change between calls, an interrupted job or an unavailable final read can leave the setting out of sync. Run governance on the latest event to reconcile before integration.

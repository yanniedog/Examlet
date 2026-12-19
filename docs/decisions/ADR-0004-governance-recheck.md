---
id: ADR-0004
title: Bind the governance decision to the inspected PR
status: accepted
date: 2026-12-19
proposer: codex/gpt-6
roadmap: P0.1a
paths: [scripts/governance/check-pr.mjs, .github/workflows/governance.yml]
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

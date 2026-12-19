---
id: ADR-0011
title: Use CodeRabbit for advisory reviews on request
status: accepted
date: 2026-12-20
proposer: codex/gpt-6
roadmap: P0.1
paths: [.coderabbit.yaml, .github/workflows/pr-coderabbit-rate-limit-retry.yml]
jay_required: true
---

## Context

[RB-1.13](../RULEBOOK.md) requires a decision record for the new root file
[`.coderabbit.yaml`](../../.coderabbit.yaml). Review quota is limited. An optional reviewer
should leave approval and merge decisions with the existing review process.

## Decision

Disable CodeRabbit's automatic review, automatic approval, review progress, commit status
and high-level summary. Request advisory feedback selectively within verified included quota.
Keep RB-0.6 in force. Check CI on the current head, address feedback, resolve discussions
and use squash merge. This file changes neither GitHub rules nor auto-merge eligibility.

## Alternatives considered

- Automatic review on every update would consume quota on repeated changes.
- Requiring CodeRabbit as a status check would block merges during quota exhaustion
  and would require a separate decision on branch protection.

## Consequences

Retire the automatic comment-triggered retry. When the vendor reports a limit,
wait for included quota to reset. A maintainer may then request another review
directly on the PR. No comment should initiate an automatic retry. Check for
queued and in-progress runs before activation. No paid usage is authorised.

Validate the YAML against the [vendor schema](https://coderabbit.ai/integrations/schema.v2.json)
and check that all five switches remain false. To roll back, restore the previous configuration through
a reviewed PR after checking inherited settings for automatic review and quota impact. Keep the automatic retry retired during rollback.

## Review

Owner approval for Examlet only, 20 December 2026 AEDT.
“Approve manual-only CodeRabbit and retire automatic retries.”

Workflow 322456946 had zero queued, running, waiting, pending or requested runs at the
preflight check. Recheck the same workflow before merge. No vendor request is needed.

| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Codex AI, queuecheck | RT | approve | 4/5. Retire the retry and check running and queued requests. |
| Codex AI, accountcheck | EC | approve | Trust 4/5. Keep feedback review independent of vendor quota. |

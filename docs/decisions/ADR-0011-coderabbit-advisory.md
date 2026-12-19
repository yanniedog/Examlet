---
id: ADR-0011
title: Use CodeRabbit for advisory reviews on request
status: proposed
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

Pending the owner's recorded decision under RB-9.3 because this changes quota handling.
The retry workflow remains active until its removal is reviewed and merged.

| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Codex AI, queuecheck | RT | approve | 4/5. Retire the retry and check running and queued requests. |
| Codex AI, accountcheck | EC | approve | Trust 4/5. Keep feedback review independent of vendor quota. |

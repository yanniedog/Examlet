---
id: ADR-0011
title: Use CodeRabbit for advisory reviews on request
status: proposed
date: 2026-12-20
proposer: codex/gpt-6
roadmap: P0.1
paths: [.coderabbit.yaml]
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

The [retry workflow](../../.github/workflows/pr-coderabbit-rate-limit-retry.yml) can issue a new
request without human action. Its login prefix test can also match other accounts. The vendor
configuration cannot prevent these requests. Before adoption, review that workflow separately
under RB-1.6 and confirm the effective settings and quota limits. No paid usage is authorised.

Validate the YAML against the [vendor schema](https://coderabbit.ai/integrations/schema.v2.json)
and check that all five switches remain false. To roll back, revert the configuration through
a reviewed PR after checking inherited settings for automatic review and quota impact.

## Review

Pending two independent committee approvals without rejection under RB-9.2 and the owner's
recorded decision under RB-9.3 because the retry path can affect quota.

| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |

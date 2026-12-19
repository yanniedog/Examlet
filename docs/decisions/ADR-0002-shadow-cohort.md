---
id: ADR-0002
title: Withhold Shadow cohort statistics until the sitting closes and the threshold is met
status: accepted
date: 2026-12-19
proposer: codex/gpt-6
roadmap: P0.14
paths: [src/worker/events.js, src/worker/index.js]
jay_required: false
---

## Context
The public stats endpoint currently exposes even a single Shadow score bucket.
[P0.14](../ROADMAP.md) separates immediate personal feedback from delayed cohort reporting.

## Decision
Filter the already fetched counters before caching. Release only the configured sitting after
the inclusive closing instant and at the configured submission minimum, with a floor of 30.
Version the internal cache key to avoid serving previous unfiltered responses from the Worker cache.

## Alternatives considered
Hiding the comparison in the UI leaves the API exposed. A separate aggregate query adds database
reads for data already present in the bounded batch.

## Consequences
The total counts submissions, without establishing unique people. A cached response may delay
publication by five minutes. Client copies cached before release can persist until expiry.
No schema, TTL, budget or storage change. If the policy fails, suppress all Shadow rows.

## Review
Independent AI committee review on 19 December 2026 under RB-9.2.

| Reviewer | Seat | Verdict | Rationale |
| --- | --- | --- | --- |
| Codex psy2 | EC | approve | Immediate personal results remain available. Suppressing small cohorts through close protects trust. Count submissions without claiming unique people. |
| Codex legal24 | RT | approve | The Worker filters by sitting, close and minimum before caching. The cache key changes and failure suppresses the cohort. |

This decision covers only the two listed Worker files. Deployment and merging remain separate decisions.

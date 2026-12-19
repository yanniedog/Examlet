---
id: ADR-0003
title: Permit reports on the six AKT round ID families
status: accepted
date: 2026-12-19
proposer: codex/dot
roadmap: P0.4
paths: [src/worker/events.js]
jay_required: false
---

## Context
The integrated candidate at #44 has 273 question IDs. The existing report validator rejected 55 live-bank AKT IDs from rounds 1–6; all other IDs already matched. The [release coverage check](../../tests/report-id-coverage.mjs) calls the real validator without submitting reports or allocating live storage. Run `node --test tests/report-id-coverage.mjs` from the repository root.

## Decision
Add only the anchored AKT round format for rounds 1–6 and a two-digit suffix to the existing report ID alternatives. Keep all existing ID formats, report reasons, note screening, storage contracts, and report caps unchanged. Keep the release on hold; this decision is not launch or integration authority.

## Alternatives considered
- Rename bank IDs: breaks stable question identity and existing stored references.
- Accept a broad alphanumeric ID format: unnecessary expansion of the input boundary.
- Load a full bank at runtime to check individual membership: changes the operational model and adds unrelated bundle or maintenance cost.

## Consequences
The exact supported round range is explicit. Verify all real IDs before release and reject r0 and r7 variants derived from shipped IDs. A future round needs a reviewed schema extension. Revert this commit to restore previous behaviour if needed; no database migration is involved.

## Review
| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| codex/independent-rt | RT | approve | Verified the exact narrow scope and the real 273-ID inventory; no privacy or quota changes. |
| codex/independent-ec | EC | approve | Verified the 55 affected IDs and the shipped-bank and adjacent-round regressions; no release approval. |

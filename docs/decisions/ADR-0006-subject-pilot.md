---
id: ADR-0006
title: Test first-user demand with original nonclinical exercises
status: proposed
date: 2026-12-19
proposer: codex/gpt-6
roadmap: Audience pilot
paths: [content/practice, scripts/build.mjs, src/js/drill.js, src/pages/subjects.html, src/pages/index.html]
jay_required: true
---

## Context
The owner requested actual expansion beyond Australian GP exams, prioritising large audiences. This experiment sits outside the frozen launch scope and does not redefine P0.8 or relax launch gates. Keep this stack independently reviewable. Explicit governance approval is still needed for activation.

## Decision
Pilot a free original IELTS Reading exercise and short introductory subject sets. Apply RB-5.7 with two independent subject reviewers for nonclinical keys, plus psychometric and integrity review. No recalled material, new professional qualifications, advice, affiliation, score prediction, account requirements, persisted answers or analytics. GP items and allocations stay separate. Review by 19 June 2027 or on a material source change.

## Alternatives considered
See [First 100](../FIRST_100.md) for driving theory, SAT and distribution assumptions. Building full exams before finding a channel would spread review effort too thinly.

## Consequences
The share link identifies only the exercise. A reload starts over. This pilot cannot establish unique visitors or readiness. No release, new charges, campaigns or automatic integration.

## Review
Independent AI design recommendations from keys and keys2 support a review-only pilot. They do not constitute owner approval or external accreditation.

| Batch | Subject reviewers | Psychometric | Integrity | Decision |
| --- | --- | --- | --- | --- |
| Reading 1–10 | keys fix 6, keys2 pass | psych pass | integrity pass | audit and freshpsych passed explicit request condition |
| Science 1–15 | keys fix chemistry 2, keys2 pass | psych pass | integrity pass | audit and freshpsych passed precise units |
| Professions 1–10 | keys pass, keys2 fix law 1 source | psych pass | integrity pass | corrected AEC path verified by freshpsych |
| Specialties 1–10 | keys and keys2 pass | psych pass | integrity pass | foundations only |

All are AI reviews. Independent chair audit resolved the two disputed keys. Shuffle non-reading choices. Short sets and easy cues preclude calibration. Follow-up content is in separate PRs.

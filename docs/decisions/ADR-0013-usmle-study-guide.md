---
id: ADR-0013
title: Add a limited USMLE study guide in P0
status: accepted
date: 2026-12-21
proposer: codex/OpenAI
roadmap: P0.13
paths: [content/program-guides.json, content/provenance/ledger.json, scripts/program-guide-check.mjs, scripts/build.mjs, src/pages/index.html]
jay_required: false
---

## Context

The owner requested USMLE as an Examlet website option and clarified that the
product can serve different disciplines and countries. The Australian GP
practice pilot remains in place. P0 currently excludes new exams and unlisted
pages, so the guide needs an explicit scope decision rather than a maintenance
exception. The existing exam preparation, content rules and release gates are
unchanged.

## Decision

Add one P0 study-guide route, `/usmle`, for Step 1, Step 2 CK and Step 3.
Link to official outlines and sample resources and offer original study-planning
suggestions. A program may declare its region and discipline as metadata;
new programs are not automatically authorised by this decision.
Do not add a USMLE question bank, model-generated exam predictions, a readiness
claim, reused exam or practice items, or any personal data, storage, paid service,
tracking or clinical recommendations.

Validate approved publisher, exact role-specific source paths and the reviewed
guide's exact content digest before generating the page, catalogue links or
sitemap. Require the reviewed state, passing review record and matching digest
in the guide's provenance ledger. Keep source copies and full deliberation
private. Public review records contain only source references, verdicts and a
concise rationale.

## Evidence and boundaries

- [Step 1 official outline](https://www.usmle.org/step-exams/step-1/step-1-exam-content)
- [Step 2 CK official outline](https://www.usmle.org/step-exams/step-2-ck/step-2-ck-exam-content)
- [Step 3 official outline](https://www.usmle.org/step-exams/step-3/step-3-exam-content)
- [Step 1 official sample page](https://www.usmle.org/exam-resources/step-1-materials/step-1-test-question-formats)
- [Step 2 CK official sample page](https://www.usmle.org/exam-resources/step-2-ck-materials/step-2-ck-sample-test-questions)
- [Step 3 official sample page](https://www.usmle.org/exam-resources/step-3-materials/step-3-formats-questions)
- [USMLE sample questions and tutorials](https://www.usmle.org/exam-resources)
- [USMLE performance data](https://www.usmle.org/performance-data)

The source pages provide exam specifications, samples and aggregate outcomes,
not verified realised topic counts by form. The guide does not make predictions
or represent an Examlet USMLE question bank. It links to source material without
reproducing it. This is not an exception to the prohibition on taking or
re-creating protected material, nor authority to change existing clinical banks.

## Alternatives

- Leave USMLE off the site and keep this work as research only. That preserves the
  original P0 scope but does not provide the requested option.
- Launch a full USMLE course. Rejected here: a bank and a validated forecast
  require independent work and are not ready to release.

## Release and rollback

All actual reviewer receipts and the content review must exist before acceptance
and release. Use the existing reviewed squash-merge and deployment path.
To roll back, revert the guide PR through that same path; it has no data migration.

## Independent reviews

| Committee seat | Verdict | Scope |
| --- | --- | --- |
| Evidence and product scope (EC), independent AI review | approve | Distinguished P0 study planning from expansion of the practice bank. |
| Risk and release (RT), independent AI review | approve | Required adversarial tests for evidence and source-path gates. |
| Integration chair, non-author AI review | accept | Both seats approved the proposal below; release still requires fresh CI and resolved reviews. |

Reviewed proposal SHA-256: `0558ac69bdc021f5a341a7d202f771319b7f10d14282d867ecea949617092776`.
The authorised substantive scope is unchanged from that proposal.

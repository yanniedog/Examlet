---
id: ADR-0014
title: Add one static exam calendar during P0
status: accepted
date: 2026-12-21
proposer: codex
roadmap: P0.14
paths: [docs/ROADMAP.md, src/pages/akt.html, src/pages/exam-dates.html, src/js/exam-dates.js, tests/e2e/exam-dates.spec.mjs]
jay_required: false
---

## Context

Jay asked Examlet to integrate exam calendars and schedules alongside public study resources. P0 normally excludes unlisted pages. Candidates need one place to check public dates without confusing the dates of an assessment with an individual appointment or a forecast.

## Decision

Add exactly one static route, `/exam-dates`, discoverable from the AKT practice hub. Show published RACGP and ACRRM schedule information with a verified date and links to the respective providers. Keep stated time zones and precision; never supply a time or time zone the provider does not state. Call month-only dates provisional on the page and do not export them. Identify StAMPS dates as conditional on enrolment numbers.

Offer one explicit, local .ics download only for entries with published calendar dates. Use all-day, timezone-independent dates and an exclusive end for multi-day ranges. Mark conditional StAMPS entries tentative. Do not export enrolment deadlines, results, unannounced dates, or appointment-based USMLE availability. Link to the official USMLE booking and transition guidance without suggesting a common current USMLE sitting.

Link publisher-hosted reports, specimen material and preparation guidance under distinct labels. Include no questions, cases, text copied from exam materials, or claims that a public report is a full paper. This decision is not a content or copyright exception.

No personal bookings, personalised calendars, deadline reminders, subscription feed, notification permission, account or auth integration, new stored data, analytics, backend changes, dependencies, polling or paid services. No other new route, exam bank, phase gate, freeze date or rulebook change is authorised.

## Alternatives

- Provider links alone are simpler but do not offer one schedule overview or portable all-day dates.
- A synchronised calendar or booking integration creates privacy, freshness and operating obligations that P0 does not need.
- An exam-agnostic scheduling backend could be considered later, but this exception does not authorise it.

## Verification and rollback

Check the date rows against the current [RACGP calendar](https://www.racgp.org.au/education/fracgp-exams/sitting-your-exams/exam-dates-and-enrolments), [ACRRM calendar](https://www.acrrm.org.au/fellowship/discover-fellowship/assessment/assessment-dates-enrolments), [USMLE booking guidance](https://www.usmle.org/bulletin-information/applying-scheduling) and [USMLE transition announcement](https://www.usmle.org/updated-timeline-usmles-designated-testing-dates-transition-will-take-place-january-2029). Test the visible entry path, date-only export in another time zone, multi-day boundaries, and omission of month-only and appointment-only timings. Keep CI and review requirements unchanged. Revert the route, entry link and export together if a discrepancy cannot be safely corrected; copied calendar files remain under the learner's control.

## Review

Both independent reviews covered the decision proposal (SHA-256 `74ab339d7a53c8f89ff9b5e42096b490609e6975c3c3e134db76370c0ec6c0dc`). The scope decision does not constitute release approval or replace exact-head CI and review.

| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Independent AI release and risk review | RT | approve | 4/5. Verified all-day UID/folding and no external effects; retain sourced dates and exact-head checks. |
| Independent AI source and evidence review | EC | approve | Verified date rows and zone precision; require Mock StAMPS entries to stay visible but excluded from export. |

The original calendar code assessed for those implementation conditions was `468b9852e44dea0bd8938d1d5fcc556d00443f73`. The replacement changes the download boundary and validation without expanding this decision.

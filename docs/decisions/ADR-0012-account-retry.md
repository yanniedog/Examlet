---
id: ADR-0012
title: Return to the intended page after a cancelled sign-in
status: accepted
date: 2026-12-20
proposer: codex/gpt-6
roadmap: P0.12
paths: [src/worker/auth.js]
jay_required: false
---

## Context

The [account client](../../src/js/auth.js) sends the practice or membership destination
when sign-in starts. The [callback](../../src/worker/auth.js) uses it on success but
drops it on cancellation or provider failure. A retry then defaults to AKT.

## Decision

Only after the existing signed, unexpired flow has matched the returned state, let the
login error page retain the same destination used for success. Reapply sanitizeNext to
the stored path. Use URLSearchParams to keep the membership fragment inside the
destination so the error page stays at the retry controls. Ignore callback-supplied destinations. Leave unmatched,
expired, unavailable and rate-limited returns unchanged. Keep the generic error codes,
cookie clearing, consent and validation rules. Never copy provider parameters, tokens,
state or user details into the return URL. Add no storage or tracking.

## Alternatives considered

Forcing every retry to AKT loses the chosen task. Saving a second copy in browser storage
creates stale intent and a new retention obligation. Using the callback query as the
destination would discard the connection with the original sign-in request.

## Consequences

The login URL may contain the original local path and query, as on entry.
Test the real redirect builder and client with the published tutor link and membership
path. Keep live sign-in verification separate and hold rollout pending that check.
Revert the callback return change to restore the generic error destination.

## Review

| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Codex AI, queuecheck | RT | approve | 4/5. Use only the matched stored path and keep early returns unchanged. |
| Codex AI, rabbitfix | EC | approve | 4/5. Keep the error visible and verify consent and return paths. |

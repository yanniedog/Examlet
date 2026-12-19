---
id: ADR-0005
title: Keep review scheduling, confidence and duplicate prevention on the device
status: accepted
date: 2026-12-19
proposer: codex/gpt-6
roadmap: P0.6
paths: [src/js/practice.js, src/js/kfp.js, src/js/study-plan.js, src/js/spacing.js, src/js/shadow-claim.js]
jay_required: false
---

## Context
RB-0.5 requires review of new saved fields. #53 and #54 add scheduling and confidence. The submission guard needs a marker shared across browser tabs.

## Decision
Retain only the optional Sure, Unsure or Guess choice per active session item, a confidentMiss flag and the current review box and due day in local history. Keep one optional shared rest-date and one set of checklist flags per current exam mode on the device. Replace those preferences on change. Use a last-attempt session marker in local history to avoid recounting a restarted answer. Existing history remains readable. Keep a pending or sent marker per Shadow sitting in IndexedDB and a local shadow-claim marker for compatibility. No score, identity or secret goes into the shared claim. No device data added here goes to the server.

## Alternatives considered
Web Locks alone cannot cover all browsers. Server-side per-user receipts conflict with the bounded anonymous design. Sending confidence or checklist data to analytics is unnecessary.

## Consequences
Clearing site data loses progress and claims. A pending submission with uncertain delivery stays unconfirmed to avoid replay. Blocks on storage can prevent submission but must leave personal results visible. No new server writes, tables, event types, pricing or policy changes. Browser state on a shared profile is shared. No deployment approval.

## Review

| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Codex device_ec | EC | approve | 5/5/4/4/4/5/5/5/4. Opt-in plans protect autonomy. |
| Codex device_rt | RT | approve | Containment 5, engineering 4, privacy and cost 5. Keep claims anonymous. |

Independent AI design reviews. The last-attempt marker protects replay of the most recent answer. Without Web Locks, simultaneous history edits remain best effort.

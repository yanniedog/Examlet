# ADR-0002: University past-question track (scoped exception to RB-0.2)

- Status: accepted (Jay asked for this track on 19 Dec 2026; AI legal committee ruling below)
- Date: 2026-12-19
- Scope: university units only. RACGP, ACRRM and every other college or licensing exam stay under RB-0.2 unchanged:
  no recalls, no past papers, no retheming of practice questions.
- ADR-0001 is reserved for adopting the rulebook v1.

## Decision

Examlet may publish questions **based on** university past exam papers when every rule below holds. The default is a
clean-room rewrite: an Examlet-original question that tests the same concept in the same style, with a new scenario,
new figures and new wording. Each item carries where it came from (institution, unit, year, sitting, question) so a
student can look up "University X, unit Y, 2015". Provenance sits in the collapsed "About this question" panel; it
never interrupts practice.

## Legal committee (AI panel, 19 Dec 2026)

Two independent roles: an IP/consumer-law barrister and a hostile university general counsel plus TEQSA investigator.
Full rulings are in the project files (`uni-bank/legal/`), not in this public repo. Binding conclusions:

| Source | Verbatim | Rewrite |
| --- | --- | --- |
| Open web, no licence or "all rights reserved" | No | Yes |
| CC BY, CC BY-ND (unaltered) | Yes, with attribution | Yes |
| CC BY-SA | Only if the item is itself CC BY-SA | Yes |
| CC BY-NC / NC-SA (e.g. MIT OpenCourseWare) | No: Examlet is commercial, a free alpha included | Yes |
| Public domain in Australia (in practice, published by 1955) | Yes | Yes |
| Behind a login, LMS or library portal | No | **No** (breach of terms, weak defence) |
| Upload sites (Course Hero, Studocu, Chegg, Scribd...), leaked or user-submitted papers, publisher test banks | No | **No** |
| Take-home or unsupervised assessments, or a sitting that ended under 6 months ago | No | **No** |

Fair dealing (ss 40, 103C) does not help a commercial service (De Garis v Neville Jeffress Pidler). A rewrite takes the
idea, not the expression (IceTV v Nine Network [2009] HCA 14; Designers Guild v Russell Williams [2000] UKHL 58).
A bank built from papers the university released itself sits outside the TEQSA Act s 114A cheating-service offence;
never offer a feature that answers a user's pasted or uploaded assessment (TEQSA v Chegg [2026] FCA 330).

## Rules (enforced by `validateUni` in `scripts/content-check.mjs` unless marked)

1. Source: `access: open`, `released_by: institution` (a staff page on the university's own domain counts), https,
   not an upload host; `assessment_type` is a final, mid-semester or sample exam; the sitting is at least a year old.
2. `mode: rewrite` needs `originality.status: pass` with longest shared word run < 8, 5-gram Jaccard < 0.10 and at
   most 2 shared numbers, plus the panel's "would the examiner recognise it?" check (new scenario, new names,
   reordered sub-questions). Mark allocations may stay.
3. `mode: verbatim` needs a CC BY, BY-SA, BY-ND or verified public-domain source and an attribution.
4. Never store source question text. At most 8 items per paper, and never present them as the paper in its order:
   group by concept.
5. Label is exactly `Based on <institution> · <unit code> · <year> <sitting> · Q<ref>`. Never "actual/real/official exam
   question", "appeared on", affiliation or endorsement words, "predicted questions", or anything inviting users to
   upload or have their assessment done (regexes in `UNI_BANNED`).
6. Only `reviewed` items ship: a subject reviewer and an originality reviewer recorded.
7. (Copy, when the UI ships) One non-affiliation line in the About panel and the terms: "Examlet is independent and not
   affiliated with any university. Questions are Examlet originals modelled on papers the institution published."
   The site-wide "past papers" copy ban in `content/legal/guards.json` stays for colleges; university pages get a
   scoped guard set in the PR that adds the UI.
8. (Process) Integrity or takedown notices: item hidden within 24 hours, no dispute.

## Consequences

- Pilot bank: 40 reviewed items in `content/uni/items.json` (accounting 12, finance 8, economics 20) from 12 open papers
  (MIT OpenCourseWare, Wisconsin-Madison, Reed, NYU Stern, Toronto, Bolton). Validated at build; not shown in the UI yet.
- **Australia and NZ gap:** Deakin, Monash, Melbourne, UNSW, ANU, Sydney, Macquarie, Auckland and VUW keep past
  papers behind a login, so the "Deakin 2015" lookup cannot be filled from open sources. Options: unit-outline-based
  practice (no invented year or question number), or permission from universities.
- Known limit: the originality metrics were scored against WebFetch extracts of each source, not the raw PDF text.
  Numbers, names and structure checks are reliable; shared-wording scores may be understated. Re-score from the raw
  PDFs before the UI ships.

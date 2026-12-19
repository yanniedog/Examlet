# ADR-0002: University past-question track (scoped exception to RB-0.2)

- Status: proposed. Jay asked for this track in his own words on 19 Dec 2026 (quoted in the PR); it becomes accepted
  when Jay approves the ADR itself (RB-9.3).
- jay_required: true
- Date: 2026-12-19
- Review committee verdicts (independent agents, not the proposer): legal and academic-integrity reviewer
  `approve-with-changes`; learner-engagement and trust reviewer `approve-with-changes`. Every requested change is
  applied in this ADR and in `validateUni`, except one noted under Consequences. Neither has re-reviewed the changes.
- Review pipeline for these items: one author agent per discipline (working from fingerprints only), then one review
  agent per discipline briefed as subject examiner, psychometrician and originality checker together. That is lighter
  than RB-5.7 (three or more reviewers in separate sessions, a chair, a final audit); Jay decides whether it is enough
  for university content or whether the full pipeline must run before the UI ships.
- Scope: university units only. RACGP, ACRRM and every other college or licensing exam stay under RB-0.2 unchanged:
  no recalls, no past papers, no retheming of practice questions.
- ADR-0001 is reserved for adopting the rulebook v1.

## Decision

Examlet may publish questions **based on** university past exam papers when every rule below holds. The default is a
clean-room rewrite: an Examlet-original question that tests the same concept in the same style, with a new scenario,
new figures and new wording. Each item carries where it came from (institution, unit, year, sitting, question) so a
student can look up "University X, unit Y, 2015": the label is one plain line on the item and institution, unit and
year are browse filters. Source links, licence and adaptation notes sit in the collapsed "About this question" panel;
nothing about copyright interrupts practice.

## Legal committee (AI panel, 19 Dec 2026)

Two independent roles: an IP/consumer-law barrister and a hostile university general counsel plus TEQSA investigator.
Full rulings are in the project files (`uni-bank/legal/`), not in this public repo. Binding conclusions:

| Source | Verbatim | Rewrite |
| --- | --- | --- |
| Open web, no licence or "all rights reserved" | No | Yes |
| CC BY | Yes, with attribution | Yes |
| CC BY-ND | Yes, unaltered, with attribution | No |
| CC BY-SA | Only if the item is itself CC BY-SA | Yes |
| CC BY-NC / NC-SA (e.g. MIT OpenCourseWare) | No: Examlet is commercial, a free alpha included | Yes |
| Public domain in Australia (in practice, published by 1955) | Yes | Yes |
| Behind a login, LMS or library portal | No | **No** (breach of terms, weak defence) |
| Upload sites (Course Hero, Studocu, Chegg, Scribd...), leaked or user-submitted papers, publisher test banks | No | **No** |
| Take-home or unsupervised assessments, or a sitting that ended under 2 years ago | No | **No** |

Fair dealing (ss 40, 103C) does not help a commercial service (De Garis v Neville Jeffress Pidler). A rewrite takes the
idea, not the expression (IceTV v Nine Network [2009] HCA 14; Designers Guild v Russell Williams [2000] UKHL 58).
A bank built from papers the university released itself sits outside the TEQSA Act s 114A cheating-service offence;
never offer a feature that answers a user's pasted or uploaded assessment (TEQSA v Chegg [2026] FCA 330).

## Rules (enforced by `validateUni` in `scripts/content-check.mjs` unless marked)

1. Source: `access: open`, `released_by: institution`, https, on the institution's own domain (`UNI_DOMAINS`; a staff
   page there counts), never an upload host; `paper_id` required, one id per paper; `assessment_type` is a supervised
   final or mid-semester exam (`supervised: true`) or a sample exam; `sitting_end` at least two years before the build.
1b. (Gate before the UI ships, not yet in CI) Drop any source question that reads like a publisher test-bank item, and
   record `testbank_check: pass` on each item.
2. `mode: rewrite` needs `originality.status: pass` with longest shared word run < 8, 5-gram Jaccard < 0.10 and at
   most 2 shared numbers, plus the panel's "would the examiner recognise it?" check (new scenario, new names,
   reordered sub-questions). Mark allocations may stay.
3. `mode: verbatim` needs a CC BY, BY-SA, BY-ND or verified public-domain source and an attribution.
4. Never store source question text. At most 8 items per paper, and never present them as the paper in its order:
   group by concept.
5. Label is exactly `Based on <institution> · <unit code> · <year> <sitting> · Q<ref>`. Never "actual/real/official exam
   question", "appeared on", affiliation or endorsement words, "predicted questions", or anything inviting users to
   upload or have their assessment done (regexes in `UNI_BANNED`).
6. Only `reviewed` items ship: distinct subject, psychometrician and originality reviewers recorded. Notes on how an
   item was adapted (for example from 2004 US GAAP to AASB/IFRS) go in `based_on.adaptation_note`, shown only in
   About, never in the explanation; accounting items carry `framework` (e.g. `AASB/IFRS`), shown beside the label.
7. (Copy, when the UI ships) In the About panel, the terms and the footer: "Examlet is independent of every university.
   Questions are modelled on, or reproduced under licence from, papers the institution published." Unit and university
   pages add one line: "Independent. Not affiliated with <University>."
   The site-wide "past papers" copy ban in `content/legal/guards.json` stays for colleges; university pages get a
   scoped guard set in the PR that adds the UI.
8. (Process) Integrity or takedown notices: item hidden within 24 hours, no dispute.

## Consequences

- Pilot bank: 40 reviewed items from 12 open papers (MIT OpenCourseWare, Wisconsin-Madison, Reed, NYU Stern, Toronto,
  Bolton). This PR adds 25 (accounting 12, finance 8, economics 5) to stay within the RB-1.5 content limit; the other
  15 economics items follow in the next PR. Validated at build; not shown in the UI yet.
- **Australia and NZ gap:** Deakin, Monash, Melbourne, UNSW, ANU, Sydney, Macquarie, Auckland and VUW keep past
  papers behind a login, so the "Deakin 2015" lookup cannot be filled from open sources. Options: unit-outline-based
  practice (no invented year or question number), or permission from universities. Phase 2: a unit-outline track for
  Australia and NZ, labelled `Unit outline: <institution> · <unit>`, with no year or question reference.
- Known limit: the originality metrics were scored against WebFetch extracts of each source, not the raw PDF text.
  Numbers, names and structure checks are reliable; shared-wording scores may be understated. Re-score from the raw
  PDFs before the UI ships.
- Not adopted: the integrity reviewer asked to retag MIT 15.401 2008 as `final_exam`. The subject reviewer, who fetched
  the PDF, found it is a sample final, so it stays `sample_exam`.

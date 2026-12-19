# Examlet Android app: committee decision (v0, 19 Dec 2026)

Jay's brief: a very user-friendly mobile version of everything on examlet.com, no feature gaps, built around phones,
minimal text, no hero or marketing copy, nothing that looks like LLM boilerplate. Same rules for desktop.
Developer: EyeX Pty Ltd (ACN 669 458 306).

Committee (AI agents, 19 Dec): mobile interaction designer ([design.md](design.md)), Android platform engineer
([platform.md](platform.md)), UX copy editor ([copy.md](copy.md)). This file is the chair's synthesis. It is a v0 draft
under the same review as `docs/RULEBOOK.md` and `docs/ROADMAP.md`.

## Decisions

1. **One codebase.** The app is examlet.com as an installable PWA, published on Google Play as a Trusted Web Activity
   (Bubblewrap). Parity is automatic because it is the same code. Capacitor is out (Google sign-in is blocked in
   embedded WebViews); native Kotlin is out (full rewrite, two codebases for agents to keep level).
2. **Interaction: "the answer sheet".** Stem at the top in the system serif; options at the bottom in thumb reach as
   answer-sheet ovals that fill with ink; a thin margin rule with one tick per question (answered, flagged notch,
   current), drag to scrub, tap for the navigator; a pace marker on the margin in timed modes. Every gesture has a
   visible button. Lab values in a half sheet. Details: design.md §1.
3. **Structure: Desk, Shelf, You.** Desk = current exam, countdown, one main button. Shelf = search-first exam
   switcher (pins and recents, Country > Institution > Unit > Year breadcrumbs), which scales to the university bank.
   You = readiness, history, calendar, plan, settings, legal. No five-tab bar.
4. **First run:** "Which exam?" and the live exams as large chips. One tap starts the free five. Sign-in only after
   question 5. Later launches open the Desk or the paused question.
5. **Look: printed exam paper.** Paper and ink colours, ballpoint-blue accent, hairline rules instead of cards, the
   oval as the only round shape. Proposed mark: one hand-filled answer oval on a ruled line. Applies to web too.
6. **Copy:** about 70% less text. Hard word budget per screen (design.md §5, copy.md), eyebrows, card blurbs,
   triads and slogan headings removed. Legal wording moves to one About sheet, footer and the pages that legally need
   it at the point of collection. Replacement strings: copy.md.
7. **Reminders without a server:** downloadable `.ics` files with alarms per sitting plus a Google Calendar link; the
   phone's calendar does the reminding. No push, no cron (cost guard).
8. **Offline:** a service worker caches pages, assets and content JSON, never `/api/*`. Needs one named Trusted Types
   policy and `worker-src 'self'`, plus an on-device "signed in" flag so the sign-in gate lets cached practice
   run offline (platform.md §4).

## Build order

The PWA steps cost nothing and help mobile web users now, so they go first. The visual and copy redesign is the
same work as the roadmap's "Redesign" track and lands on web and app together, after the 15 Jan AKT sitting so the
launch window stays stable.

| Step | What | Cost |
| --- | --- | --- |
| P-A.1 | Manifest, placeholder icons, manifest link, test | 0 |
| P-A.2 | Service worker, Trusted Types policy, CSP, offline page, tests | 0 |
| P-A.3 | Install item in the menu | 0 |
| P-A.4 | `.ics` per sitting, "Add to calendar" | 0 |
| P-A.5 | `assetlinks.json` (placeholder fingerprints) | 0 |
| R-1 | Copy cut and per-screen word budgets as a CI check (with the rulebook's copy lint) | 0 |
| R-2 | Answer-sheet question screen, Desk/Shelf/You, new tokens and mark (web and app) | 0 |
| P-A.6 | `android/` Bubblewrap project and `android.yml` building a signed AAB | 0 |
| P-A.7 | Real Play signing fingerprint in `assetlinks.json` | 0 |
| P-A.8 | Account-deletion route (Play requires it) and privacy page Android section | 0 |
| Store | Play Console organisation account | US$25 once, needs Jay's yes |

## Needs Jay

- **Approve the US$25 Play Console fee** (one-off) before P-A.6, since internal testing needs the account. Nothing earlier needs it.
- **Register the ABN** (free). An organisation Play account needs a free D-U-N-S number for EyeX Pty Ltd, which is
  easier with an ABN. Organisation accounts appear exempt from the 12-testers-for-14-days rule (platform.md §2).
- **OK the package name `com.examlet.app`.** It can never change once published.
- **React to the look and mark** (paper, ink, answer oval) before R-2 starts.

## Constraints for implementers (from PR 24 review)

- Sessions are keyed by exam/set and mode, not mode alone, and saves merge per item (two tabs or browser + app must not
  overwrite each other; completion counted once per session id).
- `/x/...` deep links need build or `_headers`/redirect handling that serves the right page; ship them with routes, not before.
- The university bank stays out of the app until its legal gate passes; its provenance text is its own, never the AKT text.
- Readiness copy makes no validation claim until the calibration success test passes.
- Ask Jay to approve the US$25 Play fee before P-A.6, because internal testing needs the account.

## Open points

- 48dp tap targets (rulebook says 44px) and serif/mono font roles need an ADR.
- Crossing out options is new: ship on web and app together or not at all.
- The rulebook's copy lint file (`content/style/copy-lint.json`, RB-2.2) does not exist yet, so banned words such
  as "unlock" still ship. R-1 should build it with the rulebook thread.
- Account deletion: the cost guard bans SQL `DELETE`; use an anonymising `UPDATE` under an ADR or an email route.
- Audience 18+ for now. School exams later would bring in Google's Families policy.

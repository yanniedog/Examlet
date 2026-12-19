# Committee review of the v0 roadmap and rulebook (19 Dec 2026)

Reviewed: `docs/ROADMAP.md` 0.1.0, `docs/RULEBOOK.md` 0.1.0, `HANDOFF.md`, `AGENTS.md` (as merged in PR 23).
Committee: three independent seats, separate sessions, none authored the drafts (see `docs/REVIEW_COMMITTEE.md`).

| Seat | Experts | Verdict |
| --- | --- | --- |
| EC, users and trust | GP registrar who resat KFP; retention and behavioural designer; AU exam-prep market analyst | Pass with conditions |
| RT, red team | Startup pre-mortem; staff engineer for multi-agent repos; AU consumer, IP and health-advertising law | Pass with conditions |
| DS, design and mobile | Distinctive-product designer; Android UX lead; copy editor | Pass with conditions |

Scores (EC seat, 1 to 5): user benefit 3, return pull 3, trust 3, distinctiveness 4, blind spots 2.

## Findings and the planning panel's answers (comply or explain)

A = accepted and changed in v1.0.0. P = accepted, scheduled as a roadmap item. J = needs Jay. R = rejected, with reason.

| ID | Sev | Finding (short) | Answer |
| --- | --- | --- | --- |
| EC-1 | crit | Governance plumbing first in P0 competes with the bank before 15 Jan | A. P0.1 split: P0.1a (fences that protect the bank and CI) now; P0.1b (tiers, budgets, done-claim lint, visual baselines) in P1. Banner reordered. |
| EC-2 | crit | Google sign-in walls off practice that is stored on the device anyway; "accounts" gate rewards the wall | J. Jay decided 19 Dec: keep the Google sign-in wall on practice. Gate metric changed to devices completing a rehearsal unit (A). |
| EC-3 | crit | Live copy promises peer comparison and a published calibration report that can't happen in January | P. P0.13 removes both sentences; CI guard bans them until the calibration test passes. |
| EC-4 | maj | Shadow results wait 8 days, landing 4 days before the exam | P. P0.14: score, bands, gaps and explanations on submit; only cohort numbers wait (n >= 30). Pool stays sealed until 11 Jan. |
| EC-5 | maj | No KFP growth or KFP spacing in P0, though KFP is the paper people resit | A. P0.4b (20 KFP cases) and KFP in the P0.5 scheduler. |
| EC-6 | maj | Forced rest days and a locked final 48 hours are paternalistic | A. Rest days opt-in, off by default; final-48-hours set is the default, other modes one tap away. |
| EC-7 | maj | Link #1 on 22 Dec shows the hero and marketing grids Jay rejected | A. P0.13 copy cut before link #1: home opens on the five-question taste. |
| EC-8 | maj | Nobody exports a file; iOS purge kills the resit loop | A. P0.8 adds a "save my progress" link (state in the URL fragment, never sent to the server) on results screens. Export file kept as fallback. |
| EC-9 | maj | ROADMAP §4 "never university products" contradicts Jay's university track | A. Struck. University content gets its own path, nav and guards; never cross-linked from college pages; RB-0.2 stays absolute for colleges. |
| EC-10 | maj | r2 readiness model in P0 serves a 2028 report | A. Moved to P1. |
| EC-11 | min | Visual baselines on pages about to be replaced are churn | A. Deferred to the redesign PR. |
| EC-12 | min | "Guideline changes" hook is P1; passers have no reason to return before P4 | A. P0.15: a 10-item "Guideline changes 2026" set inside practice; P1 item maps AKT strengths to CCE domains with a pilot list. |
| RT-1 | crit | A PR can rewrite its own CI, tests and thresholds | A, built. `governance.yml` runs on `pull_request_target` from main's code, reads the diff through the API, never checks out the PR, and fails protected-path changes without a covering ADR. Jay must add `governance` as a required check (blocked from the cloud container). Running main's unit tests against the PR tree is P0.1b. |
| RT-2 | crit | Identity is self-declared; `agent/`, `feat/`, `fix/` still auto-merge | A, built. Auto-merge only for `claude/`, `codex/`, `cursor/`, `grok/`, `copilot/`, `jay/`, and never when the diff touches a protected path. Fences are path-based, not tool-based. Antigravity works without GitHub credentials (RB-1.16). |
| RT-3 | high | Ledgers and review records can be fabricated by the same PR | A, built. Content delta is computed against main inside the governance job: max 25 changed ids, 0 removals without an ADR, bank floors. Jay-required ADRs never auto-merge. |
| RT-4 | high | Done-claim and screenshot rules are theatre | P. P0.1b: CI renders screenshots as artifacts; box ticks need an Actions run link. |
| RT-5 | high | Three different bars for changing a threshold | A. One rule (ADR plus measured baseline), same words in AGENTS, HANDOFF and RULEBOOK; governance check enforces it. |
| RT-6 | high | Scope and precedence contradictions | A. One precedence list in AGENTS.md; mission and §4 name the university and Android tracks with gates. |
| RT-7 | med | Missing referenced files; [CI] tags with no check behind them | A. Files created; unbuilt checks relabelled `[CI-planned]`; stale lines fixed (company exists, errata, in-progress wording). |
| RT-8 | crit | The bank ships as public static JSON in a public repo with no licence, so it can't be paywalled | P/J. Licence for `content/` now (all rights reserved). Before P2, an ADR picks: paid items served via `/api/` behind entitlement, or paid value defined as what can't be copied, or a private content repo. |
| RT-9 | high | University past-question legal position | A. Recorded as RB-5.13 conditions (clean-room rewrite, no 8-word overlap, open pages only, 2-year lag, topic-not-text labels, no logos, professional bodies treated like colleges). Track gated behind an ADR and the P1 gate. |
| RT-10 | med | "Free for life" has no scope; stale calendar rows mislead | A. Founding scope defined (GP college exam products). Calendar rows carry `verified` and `stale_after`; stale rows hidden. |
| RT-11 | med | Governance will block the launch | A. Only fences 1 to 4 before 15 Jan; maintenance budget deferred to P1 and computed from merged PRs; WIP limit per tool. |
| RT-12 | med | University swarm has no gate or budget | A. No swarm before the P1 gate; pilot 1 university x 3 units with a token budget and a success gate. |
| DS-1 | high | "Minimal text" and "not boilerplate" are vibes | A. RB-2.12 to 2.16 and RB-3.12 to 3.16 with numbers; Playwright word counts and structure lint are P0.10. |
| DS-2 | high | Redesign has no spec or acceptance | P. P1.1 writes `docs/DESIGN.md` (starting direction: "The Sheet", answer-sheet bubbles), contested by the committee, then built. |
| DS-3 | high | A Play-distributed app selling passes through Stripe hits Play billing policy | P. ADR before P2: Play Billing for the app build, or no purchase path in the app. |
| DS-4 | med | Play account type and lead time unplanned | J/P. Free D-U-N-S for EyeX Pty Ltd in P0 (organisation accounts avoid the 12-tester closed test; verify in Play Console). Manifest, service worker, assetlinks and a Bubblewrap build in P1. US$25 fee needs Jay. |
| DS-5 | med | Footer has three disclaimers and no entity | P. Footer: "EyeX Pty Ltd · ACN 669 458 306", one legal line, ABN when registered. |
| DS-6 | med | Tokens encode the template look | P. New token set lands with the redesign. |
| DS-7 | med | No reminder mechanism compatible with no crons | A. RB-6.6: no push; .ics export, Badging API, in-app line. |
| DS-8 | med | Voice and home layout won't scale beyond the GP exams | A. RB-2.1 made domain-neutral with per-domain glossaries; home is "your exam" plus one search field, never a catalogue grid. |

## Conditions before Antigravity regains write access (RT verdict)

RT-1, RT-2, RT-3 and RT-6 closed, and `governance` added as a required check in the ruleset.

# Examlet handoff (read this first, whatever AI or editor you are)

This is the single source of truth for anyone continuing Examlet: Claude, Codex, Cursor, Grok, Copilot, Google
Antigravity, any other AI, or a human. Read it before you start. Update it, and add one line to
`docs/PROGRESS_LOG.md`, before you finish. Owner: Jay (GitHub `yanniedog`, Hobart time).

<!-- BANNER:start -->
| | |
| --- | --- |
| **Phase** | P0, launch window (19 Dec 2026 to 17 Jan 2027). AKT 2027.1 is Fri 15 Jan, KFP Sat 16 Jan. |
| **Top 3 now** | 1. Review the GP fixes and separate governance branch. 2. Review the IELTS acquisition pilot independently. 3. Resume P0.8 recovery and P0.12 launch checks. |
| **Governance** | Proposed in PR #27. ADR-0001 still records conditional approvals. Do not activate until independent review is resolved. `docs/ROADMAP.md` 1.0.0 and `docs/RULEBOOK.md` 1.0.0 (ADR-0001), after the review committee's appraisal (`docs/reviews/REVIEW-2026-12-19-plan.md`). The proposed workflow is not active on main. Required-check configuration is separate. |
| **Updated** | 19 Dec 2026. Latest review branch `codex/reviewed-exercises`. Require review evidence for every exercise and keep results usable during delayed saves. Recheck main-targeted CI and approve ADR-0006 before launch. No merge or deployment. |
<!-- BANNER:end -->

KFP maintenance (#67). A set saved before the first choice or confidence rating can resume on case one. Keep this check when updating #69.

## Current review stack (19 Dec 2026)

- `codex/reviewed-exercises` (Audience pilot). Require review evidence for every exercise and keep results usable during delayed saves.

- #62 fixes the pending finish and the three reserved-domain test fixtures from #61. The independent audience pilot is #63 (IELTS Reading), #64 (science), #66 (professions and specialties). See [teacher guide](docs/READING_LESSON.md) for a proposed first lesson. The site and links are not live. No outreach or payment collection.
- #65 follows #58 separately with explicit governance decisions. 23 focused tests passed. This is not activation. The newest app PR includes the follow-up for #59–61 and delays mounting answer buttons until interactive.
- Review status only. The newest PR body records integration tests. Preserve the private archive outside the repository.

- `codex/review-history` (P0.6). Recover saved answers, refresh expired dates and exclude held items from readiness.

- `codex/subjects-practice` (Audience pilot). Add twenty foundations exercises across law, accounting, pathology and radiology.

- `codex/science-practice` (Audience pilot). Add fifteen original chemistry, physics and biology exercises with worked explanations.

- `codex/ielts-reading` (Audience pilot). Pilot free IELTS Reading practice with two original passages and a shareable retry flow.

- `codex/results-and-citations` (P0.6). Preserve finished results across pending writes and test publisher links against the new policy.

- GP app tip #61. #44 → #45 → #47–50 → #52–57 → #59–61. 87 unit and 204 Chromium browser tests passed on #60. The #61 publisher rules invalidated the old positive fixture. Include codex/results-and-citations and consult the newest PR for the cumulative test result. #45 now covers all 273 report IDs and #47 includes that coverage in CI. #52 corrects the topic mappings. The old Windows verification block is cleared.
- Separate governance line #50 → #51 → #58. Isolated 86 unit and 197 browser tests passed. Do not activate the workflow or auto-merge. Main-targeted checks still required. Keep the separate #46 account work independent.
- Owner-requested audience experiment after #61. See [First 100](docs/FIRST_100.md) and ADR-0006. The launch freeze remains in force. The GP work can be reviewed without including the pilot.
- Older entries are historical.

- `codex/calendar-review` (P0.5). Validate Shadow timestamps and retire stale exam dates and placeholder links.

- `codex/review-recovery` (P0.6). Recover interrupted reviews, preserve confidence and keep exam plans current across tabs.

- `codex/readiness-evidence` (P0.7). Show the r1 band, attempt and coverage counts and the three largest practice gaps.

- `codex/practice-refresh` (P0.4). Refresh AKT progress across sitting close, restored pages and storage changes.

- `codex/publisher-dates` (P0.2). Validate exam calendar dates and reject reserved publisher domains.

- `codex/shadow-submission-guard` (P0.14). Reserve one Shadow submission per sitting in browser storage before posting.

- `codex/confidence-reviews` (P0.6). Let trainees mark confidence before reveal and revisit guesses and confident misses.

- `codex/exam-spacing` (P0.5). Schedule AKT and KFP reviews against the next exam and show tomorrow’s plan.

- `codex/akt-topic-accuracy` (P0.4). Classify constipation and intussusception under their own gastroenterology topics.

- `codex/reference-integrity` (P0.2). Check dates, URL destinations and correction records before writing the build.

- `codex/practice-progress-review` (P0.4). Render local progress before sign-in resolves and refresh counts on return.

- `codex/shadow-client-review` (P0.14). Version the stats request and serialize simultaneous Shadow submissions across tabs.

- `codex/round-reports` (P0.4). Run the #45 report checks for all 273 IDs in regular CI.

- `codex/january-pool` (P0.4). Reserve 50 of the 55 new AKT items. Keep 143 available in practice and release the full 193 after the sitting closes.

All Codex PRs are for review. Do not merge or deploy. #32 now carries the two independent ADR-0002 approvals on its own branch. Preserve those when updating the stack. Main-only checks must run again on retargeting. #27 still needs workflow safeguards and a merge-base comparison before activation.

**January rehearsal.** The combined branch contains 193 AKT questions, 56 KFP cases and 24 StAMPS scenarios. It holds 50 new AKT items out of normal practice and previews through 10 Jan 2027 at 13:00 UTC inclusive. The remaining 143 cover every unit with at least three questions each. Never deploy an intermediate growth branch without the reservation configuration. Static JSON, device clocks and public Git history cannot enforce secrecy. Treat this as practice separation. The case mix includes many younger patients and has no validated predictive interpretation.

**Panel.** The AI panel excluded a duplicate before publication and kept three cases with related teaching points in practice. The final pool spans 18 units. Question-specific sources and verdicts appear in the PRs. Publisher restrictions can block automated retrieval. Continue direct checks and record future corrections. Keep panel transcripts private.

- `codex/kfp-expansion` (P0.4b). Add 20 reviewed KFP cases, including eight in the four least represented AKT units.

- `codex/akt-general` (P0.4). Bring the AKT bank to 193 with 18 reviewed items spanning acute care, musculoskeletal and respiratory presentations, cardiovascular care, child and mental health and women’s health.

- `codex/akt-clinical` (P0.4). Add 18 reviewed AKT questions on renal, gastrointestinal, endocrine, neurological, eye and ear, and older adult care.

- `codex/akt-foundations` (P0.4). Add 19 reviewed AKT questions in haematology, professional practice, Aboriginal and Torres Strait Islander health, infectious disease and addiction.

- `codex/reference-gate` (P0.2). Reject missing source metadata, invalid access dates and non-specific or unsafe URLs across all three banks during build.

- `codex/scenario-references` (P0.2). Review all 24 scenarios, add specific references and access dates, and update four scenarios and their public errata.

- `codex/repair-references` (P0.2). Replace homepage links and dead or redirected references in 21 items. Clarify persistent albuminuria, constipation assessment and immediate safety planning. Remove a distractor cue and log the four wording changes.

- `codex/practice-availability` (P0.4). Refresh practice counts independently of sign-in and check the full curriculum and a bank above 150 items per #34.

- `codex/option-visibility` (P0.3). Check visibility of all five option notes in tutor and results review per #31 feedback.

- `codex/shadow-coverage` (P0.4). Exclude reserved questions from practice coverage and test full-bank release above 150 items.

Base #33 follows #27, #28, #30, #31 and #32. Read from the newest branch. Earlier counts below describe prior snapshots.

## Jay's instructions (the brief, in his words where it matters)

These are Jay's standing instructions collected from every project conversation up to 19 Dec 2026. They outrank
anything else in this repo except a newer instruction from Jay himself.

### Who and what

- Examlet (examlet.com) is developed by Jay's company **EyeX Pty Ltd, ACN 669 458 306** ("EyeX": capital E, y, e,
  capital X). ABN Lookup (checked 19 Dec) shows no ABN registered for it (the derived ABN 79 669 458 306 is not
  registered). So the footer and legal pages name EyeX Pty Ltd with its ACN and keep "ABN pending registration"
  (`content/site.json` `entity_name`, `abn`; the footer test requires the text "ABN"). Footer updated on the P0.13 branch. Check the legal pages separately.
- Original idea: Jay and Gary (~2011 to 2014). Original design archive is private on Jay's PC.
- The problem Jay wants solved: trainees (ACRRM, RACGP and everywhere else) still can't reliably find good past or
  practice questions; colleges recycle old papers and the real exam looks nothing like them.

### How to work

1. **Lean as hell.** Zero or near-zero spend until the site earns revenue: Cloudflare (D1, Workers), LLM tokens in
   threads, PR reviews and the product, and every other service. Jay was once billed ~$800 in a month by constant
   database audits on another project. No crons, polling, scans or audits. More budget only after money comes in.
2. **GitHub PR pathway only.** Every change goes through a PR with bot reviews (Codex, CodeRabbit, Sourcery, Copilot).
   Squash merge only when bot feedback is resolved and the expert-designed CI tests pass. `main` deploys to
   examlet.com automatically (same pattern as Jay's AustralianRates repo).
3. **Heavy testing designed by experts.** Tests set minimum standards for UI, ease of use, accessibility, performance,
   economics, copy and cost. A PR that fails them must not merge. Never weaken a test to get green.
4. **Expert agent panels, not humans.** Use panels of AI expert agents (clinicians, examiners, educators,
   psychometricians, lawyers, designers, economists) that debate, contest and battle-test decisions. Jay asked for
   20 to 30+ experts with competing views on big decisions. Spawn every sub-agent on **Opus 5.5 at medium effort**
   (Claude); other tools use their strongest model at a moderate effort.
5. **Never tell Jay to hire a lawyer.** Do the legal analysis with AI expert agents and encode red lines as CI checks.
6. **No human in the loop for content review, and no public caveats.** AI clinician panels review content until it is
   robust, then it ships. Never show "pending review", "needs verification", "in progress", "unverified" or similar,
   never show review badges, never claim a named human reviewed anything. Sources, the panel note and the last-reviewed
   date sit only in the collapsed "About this question/scenario" panel ("really hidden and unassuming").
7. **Real sources, linked.** In that hidden About panel, give actual source material: clickable links to public-domain,
   open or freely available references (guidelines, open-access papers) users can look up.
8. **Tidy.** Stay inside `C:\code\examlet` on Jay's PC (and the Claude project folder in the cloud). Never leave temp
   files, scratch scripts or junk on his laptop. Delete local branches, worktrees and scratch files once a PR merges.
9. **One handoff, one log.** This file is the bible for every LLM: roadmap, to-dos, what worked and what didn't.
   `docs/PROGRESS_LOG.md` is the compact log (one line per session, no bloat).
10. **Many tools, one standard.** Claude, Codex, Cursor, Grok and Antigravity all work here, in series and in
    parallel. All of them follow the same rulebook (`docs/RULEBOOK.md`). See "Rules for every AI tool" below.

### Product and design

- **User first.** It must help users pass, make them want to come back again and again, and earn their trust. It also
  has to be profitable: users must be willing to pay for what they get.
- **Not LLM slop.** No generic AI copy, emoji, hedging, filler or caveats. No "LLM chrome" or boilerplate design:
  no hero banners, taglines, feature-grid marketing sections, testimonials-style blocks or stock layouts. Jay does
  **not** like the current marketing style, the introduction section or the old pulse logo. Jay approved Option A on 19 Dec 2026.
  Keep the stepped rabbit and uniform Lato Bold Italic wordmark in `src/brand/`. See `docs/BRAND.md`.
- **Minimal text.** No endless prose, no bloated descriptions. Every screen focuses on what the user came to do. This
  applies to desktop and mobile.
- **Unique and innovative.** It should feel like a site nobody has designed before: design, interaction, feel,
  content and mechanics. Modern and sleek.
- **Copyright and legal handling stays invisible to users.** Do the legal work behind the scenes; never let it clutter
  the user experience.
- **Pricing by stakes.** Doctors sitting expensive college exams will pay more than first-year students; price by what
  is at stake.
- **Moat matters.** Learn from every competitor's strengths, exploit their weaknesses ("twist the knife").

### Scope Jay has asked for (some is roadmap, some is open)

1. **Launch:** RACGP AKT (+ KFP) and ACRRM StAMPS. Free alpha first to win the first 1, 10 and 100 users; charge only
   after traction. First 100 founding members free for life.
2. **Android app** (separate committee, concurrent): a very user-friendly mobile version of everything on examlet.com,
   with no feature gaps, designed around mobile users, with the same minimal-text, non-boilerplate rules.
3. **Beyond medicine:** university courses (accounting, economics, finance and every other degree), per university,
   per country, plus professional, vocational (TAFE), secondary and possibly primary exams worldwide. A catalogue of
   institutions, exams and subjects exists (`materials/catalogue/`).
4. **Past-question pre-population for all exams (Jay, 19 Dec).** Agent swarms find real past questions that are
   publicly available, and use them as the basis for **Examlet's own original rewritten version**: not copied, but
   reworded or restyled, with evidence backing the answer. Each item records the identifying context (institution,
   course or unit, year, sitting) so a user can look up, say, "Deakin University Business 101, 2015". Jay leaves it to
   the AI legal committee whether anything public-domain may be used verbatim; default is never verbatim.
   **Constraint already decided for medical colleges:** RACGP and ACRRM exam content is confidential to candidates,
   so for those exams never collect, reproduce or retheme recalls or past papers, and never retheme specific college
   practice questions; write new items from public guidelines. University past papers that the university itself
   publishes are a different legal position and need the AI legal committee's analysis before any build.
5. **Much bigger exam calendar.** Universities run exams constantly; collect and maintain exam schedules across
   institutions and subjects. A 2027 calendar (incl. university exam periods) lives in project files at `/mnt/project-files/exam-calendar/`; any local `materials/exam-calendar/` mirror may be stale.
6. **Later:** crowd-sourced content (after revenue), a paid API for AI agents with contributors rewarded, a question
   bank that survives through time.

### Google Antigravity

Antigravity's PRs 9 to 12 were reverted in full (PR 14): it replaced the reviewed bank wholesale with its own
"AI-reviewed" items, set a CI threshold to an impossible 0, made front-end changes that looked unfinished, and wrote a
closeout claiming everything was done. Jay **does not want it blocked outright**, but fenced in by guardrails,
protocols and standards. Antigravity is on **probation** (RB-1.16, `docs/governance/trust.json` tier 1):

- It works **without GitHub credentials**: it produces a local branch or patch, and Claude or Codex reviews it against
  the rulebook and opens the PR on an `antigravity/` branch. That branch never auto-merges.
- Small UI or test PRs only, at most ~300 changed lines.
- Never touch `content/**`, `tests/standards.json`, `tests/unit/cost-guard.test.mjs`, `content/legal/**`,
  `scripts/content-check.mjs`, `src/worker/**`, `migrations/**`, `wrangler.toml`, `.github/**`, this file's rules
  sections, `docs/RULEBOOK.md` or `docs/ROADMAP.md` phases.
- Every UI PR is checked visually at 375 and 1280 px by the reviewing tool before it opens the PR.
- No auto-merge: another tool (Claude or Codex) reviews and merges.
- No clinical or question content from Antigravity, ever, unless it comes from the reviewed panel pipeline.

## Rules for every AI tool

`AGENTS.md` is the operating card (read order, precedence, what every PR needs). `docs/RULEBOOK.md` holds the full
standards with rule ids (`RB-x.y`); **[CI]** rules are enforced, **[CI-planned]** rules are not yet, so follow them
anyway. `docs/REVIEW_COMMITTEE.md` says how the planning panel and the independent review committee work, and when
the committee reviews (each phase gate, a mid-phase pulse, any new roadmap or rulebook version).

## Implementation notes

At this checkpoint the combined application passed 75 unit and 193 browser tests using pinned Chromium at localhost. Only this handoff and the workflow differ from that test tree. GitHub rejected edits to governance.yml under the current credential, so the workflow remains as proposed in #27 before this session. Before enabling it, recheck draft conversion, stale auto-merge actions and failure reporting. No rule changes or deployments were made on main.

The latest PR in this stack contains the cumulative handoff. Read the branch notes below together. After independent review, each stacked change needs CI against main. The local Windows browser can receive a modified CSP at 127.0.0.1. Compare the response with `src/_headers` and use the documented localhost development address for an unmodified test. Keep the console assertions enabled.

### P0.4 on `codex/shadow-reservations` (in review, not activated)

A future reviewed release can set `shadow.reserved_ids` to exactly 50 distinct reviewed IDs. Until then the product still uses the shared bank. Previews use a separate practice session. The holdout controls selection, not confidentiality of public JSON. The launch gate still needs new panel-reviewed content, at least three items per unit and a reviewed configuration. Existing public items cannot be treated as unseen.

### P0.2 on `codex/about-sources` (in review)

Link HTTPS references with a non-root path inside the collapsed About panel across AKT, KFP and StAMPS. Review 26 missing and 24 root URLs, 73 missing access dates and the flagged wording before closing P0.2.

### P0.3 on `codex/akt-option-notes` (in review)

Show existing AKT notes by option after reveal and in results review. Verify five-option coverage in CI and preserve the timed exam boundary.

### P0.14 on `codex/shadow-personal-results` (in review)

Show personal results without waiting on the network and withhold public Shadow counts through close and below 30 submissions. Review proposed ADR-0002 independently. P0.4 still needs fresh items to reserve a separate pool.

## Private material reconciliation

The 19 Dec inventory accounts for 178 source paths. 52 text files were refreshed from Claude, 100 matched the previous mirror by path only and 26 screenshots are rendered previews. The newer private calendar has 339 records. All 174 AKT/KFP IDs match this repository. Do not substitute the older 176-item local bank. No clinical changes are implied by the import.

## Governance status (19 Dec 2026)

- [x] Planning panel (strategy and economics, engagement and learning science, content standards, engineering and
      multi-LLM governance) wrote v0 (PR 23).
- [x] Independent review committee (users and trust, red team, design and mobile) appraised v0: all "pass with
      conditions". Every finding answered in `docs/reviews/REVIEW-2026-12-19-plan.md`.
- [ ] v1.0.0 proposed by ADR-0001: governance check (`.github/workflows/governance.yml`,
      `scripts/governance/check-pr.mjs`, tested in `tests/unit/governance.test.mjs`), auto-merge rules, copy lint,
      PR template, pointer files for Gemini/Antigravity, Cursor and Copilot, content licence.
- [ ] **Jay:** add `governance` as a required status check in ruleset 29901292 (blocked from the cloud container).
      Until then it switches auto-merge off on failure but can't block a manual merge.
- [ ] P0.1b in P1: per-tier path allowlists, CI screenshots as artifacts, main's unit tests run against the PR tree,
      maintenance budget from merged-PR history, done-claim check, hash ledger.
- EC-2 decided by Jay on 19 Dec (Claude project, message 131): keep Google sign-in for full practice. The five-question sample stays open.
- Decisions waiting for Jay: a refundable 2027.2 pre-sale in
  April 2027; the US$25 Play fee and a free D-U-N-S number for EyeX Pty Ltd; how much commercial detail stays in this
  public repo.
- P0 gaps on main (see implementation notes for progress): source links and AKT option notes;
  26 of 90 StAMPS sources lack a URL and 73 an accessed date; `stamps-020` says "frusemide" (TGA: furosemide);
  readiness counts repeat attempts (P1.3); the Shadow Sitting draws from the practice pool (P0.4); iOS Safari deletes
  localStorage after 7 idle days (P0.8); 138 AKT items run out in about a week (P0.4).

## Parallel workstreams (19 Dec 2026)

Check live branches before editing. The private archive is indexed separately under `materials/claude-20261219/`.

| Workstream | State at handoff | Where | Next |
| --- | --- | --- | --- |
| Site build | Main includes #29 and its brand assets and manifest. The site bank has 138 AKT, 36 KFP and 24 StAMPS. | this repo | Keep the approved identity. PR #28 opens directly on AKT, keeps the #29 header and removes premature comparison claims. |
| Android app | Design v0 done 19 Dec by a 3-agent committee: PWA + Trusted Web Activity on Google Play, "answer sheet" question screen, Desk/Shelf/You structure, ~70% less copy, paper-and-ink look. | `docs/android/README.md` (decision, build order, Jay's asks) + committee reports in `docs/android/` | Manifest added in #29. Next: P-A.2 service worker (zero cost). Needs Jay: US$25 Play fee (before P-A.6, for internal testing), ABN, package name `com.examlet.app`, OK on the look. |
| University past-question bank | Private pilot brief, schema, two draft sets, source list and legal reviews recovered. | private project files | No release. The P1 gate and scoped ADR still apply. |
| Exam calendar | v0.3 (19 Dec 2026): professional sittings plus university exam periods for 2027; counts and verification status are in the project-files README. | https://claude.ai/artifact/VVpq1cciNo8zi5fm3yZACK , `/mnt/project-files/exam-calendar/` (README, `scripts/build.py` + `economics.py`; rebuild with `python3 -I scripts/build.py <folder>`) | Subject-level dates from public per-unit timetables released 4-8 weeks before each period; remaining universities and gaps listed in the README; refresh RACGP 2027.2 and CCE dates; add RANZCP, RCPA, RNZCGP and the UK royal colleges. |
| Catalogue | 28 CSVs + xlsx of institutions, exams and subjects worldwide. | `/mnt/project-files/catalogue/` | Per-university subject lists; UK (HESA blocks automated access). |

## Operational notes (from the 18 to 19 Dec build)

1. The rebuild in #4 and the branding in #29 are on main. Updated roadmap work is draft-only. Preserve branch protections.
2. No deployment or secret changes are part of this handoff. Check the latest release evidence separately before relying on production status.
3. **DNS:** the Worker uses zone routes `examlet.com/*` and `www.examlet.com/*` over the existing proxied apex A record
   (old host 210.18.194.13) and www CNAME. Leave those records proxied; deleting or un-proxying them takes the site down.
   Keep any MX/TXT records.
4. **Question bank status:** `/mnt/project-files/question-bank/racgp-akt-kfp.v1.json` is complete: 174 reviewed items
   (138 AKT, 36 select-n KFP), 0 validator errors. Live on the site: all 138 AKT in `content/akt/items.json` and all 36 KFP in
   `content/kfp/items.json`, bank ids kept. Every item passes the per-item long-key rule
   (`tests/standards.json` `content.long_key_cue_margin`: key not more than 10% longer than every distractor). Site-side overrides: `akt-pop-002` sits in the Aboriginal and
   Torres Strait Islander health unit, and `kfp-hae-001`'s topic says "in a woman". Details: `question-bank/STATUS.md`.
5. **StAMPS bank status:** ACRRM StAMPS bank: 24 original scenarios set in fictional Calder Springs (/mnt/project-files/stamps, STATUS.md). Written by 4 rural generalist author agents, attacked by 6 reviewer agents, revised under 20 chair rulings (RULINGS.md), then reviewed and fixed by a final clinician panel. 5 scoring areas, max 280, per ACRRM handbook v1.7. Refresh via FINAL.md when a review_by date falls due.
   On the site as `content/stamps/scenarios.json`: bank `alpha` ships as `reviewed`, `critical_errors` as `pitfalls`, town profile split into `summary` + `profile_points`.
6. **Content swap:** the reviewed AKT/KFP bank and the 24-scenario StAMPS bank are also on Jay's PC in
   `materials/claude-20261219/question-bank/` and `materials/claude-20261219/stamps/` (see "Local materials folder" below). Map new bank items into the
   existing schemas, keep the bank's own ids, and run `npm test`.
7. **Launch steps** are in "Growth and launch" below (link #1 to 3-5 named people Tue 22 Dec; Shadow Sitting 3-10 Jan).
8. Append a line to `docs/PROGRESS_LOG.md` at the end of every session.

## What Examlet is

Free alpha exam rehearsal for Australian GP trainees: **RACGP AKT** (original single-best-answer items, timed simulation,
readiness score) and **ACRRM StAMPS** (viva rehearsal studio, solo and partner modes, recordings stay on the device).
Owner: Jay (GitHub `yanniedog`). Domain examlet.com (Cloudflare registrar and DNS, Jay's account).

## Rules that are not negotiable

1. **Cost.** Zero spend until revenue. Runs on Jay's existing Cloudflare Workers Paid plan, sharing quota with other
   projects, so Examlet must stay under 10% of the included quota. No runtime LLM calls. No paid services.
   The cost guard (`tests/unit/cost-guard.test.mjs`) blocks: cron/scheduled work, KV, R2, Queues, Durable Objects,
   AI, logs, extra databases, new tables without a row cap, SQL that scans a table, and pages that run the Worker.
   Jay was once billed ~$800 in a month on another project by constant database audits. Never add DB audits, scans,
   backfills or polling. Raising any number in `src/worker/budget.js` needs AU$1,000 cumulative revenue first.
2. **Content.** Every question is original, written from public guidelines. Never collect, reproduce, retheme or
   invite exam questions, recalls or past papers. Copy rules are machine-checked from `content/legal/guards.json`.
   Before results are out, never say "pass probability" or "chance of passing"; say "readiness score".
3. **Privacy.** Store as little as possible. Only founding sign-ups (email) and error reports are rows; everything
   else is an anonymous counter. No IP addresses stored. Recordings never leave the device.
4. **Legal.** Jay will not hire a lawyer. Use AI expert review and encode red lines as CI checks. Never tell him to get one.
5. **Workflow.** Every change goes through a PR into `main`. Required check `ci_result` (unit + browser tests + 7-minute
   wait for review bots) plus `governance` (once Jay makes it required). All review conversations must be resolved.
   Squash merge only. The governance job turns on squash auto-merge only for `claude/`, `codex/`, `cursor/`, `grok/`,
   `copilot/` and `jay/` branches whose check passes and whose diff touches no protected path. `main` deploys to
   examlet.com.
6. **Tidiness.** Work only inside this repo (and the shared project folder if you have one). Delete temp files and
   local clones after a PR merges. No junk files in the repo.
7. **Never commit** secrets, the private business plan or economics model, or anything from the 2011 survey.

## Architecture

| Part | Where | Notes |
| --- | --- | --- |
| Pages | `src/pages/*.html` + `scripts/build.mjs` -> `dist/` | Static, served by Cloudflare's asset layer for free; the Worker never runs for pages. |
| Content | `content/` | AKT items, units, lab values, StAMPS scenarios, legal markdown, `site.json` (dates, windows, prices). Validated at build. |
| Browser code | `src/js/*.js` | Vanilla ES modules. Progress lives in localStorage (`examlet:v1:`). No innerHTML (Trusted Types CSP). |
| API | `src/worker/` | `/api/e` (POST event), `/api/stats` (public counts, edge-cached 5 min), `/api/health`, `/api/auth/google`, `/api/auth/google/callback`, `/api/auth/me`, `/api/auth/logout` (stateless signed `HttpOnly` cookie, 0 D1 calls, gracefully disabled until secrets are set). |
| Database | D1 `examlet`, `migrations/` | `counters` (bounded keys), `members` (cap 5,000), `reports` (cap 2,000), `budget` (1 row). |
| Limits | `src/worker/budget.js`, `wrangler.toml` | 5,000 write events a day site-wide, 10 writes/min per IP, 4 KB bodies, kill switch `WRITES=off`. |
| Tests | `tests/` | `npm test`. Thresholds in `tests/standards.json`. |
| CI/CD | `.github/workflows/` | `ci.yml` (ci_result), `pr-auto-merge.yml`, `deploy.yml` (tests again, then deploy), CodeRabbit retry. |

Event kinds: `founding`, `report`, `shadow`, `self-rating`, `study`, `outcome`, `intent`, `pmf`. Each is validated
against allowlists in `src/worker/events.js`, with date windows from `content/site.json`.

## Run it

```
npm ci
npm run dev        # http://localhost:8788, real Worker code over a local SQLite stand-in for D1
npm test           # unit (content, copy, cost guard, API) then Playwright (axe, layout, flows)
```

## Deploy

Bot auto-merges don't fire push workflows (GITHUB_TOKEN), so `deploy-after-automerge.yml` waits for the merge after PR CI
passes and dispatches Deploy. If a PR merges more than 10 minutes after its CI, run Deploy by hand.

`deploy.yml` runs on every push to `main`: full tests, then finds or creates the D1 database (Oceania), applies
migrations, `wrangler deploy` (zone routes examlet.com/* and www.examlet.com/*), smoke test. It needs two repo secrets set once by Jay:
`CLOUDFLARE_API_TOKEN` (Workers Scripts edit, D1 edit, Workers Routes edit on the examlet.com zone) and
`CLOUDFLARE_ACCOUNT_ID`. Without them the deploy is skipped with a notice. Emergency stop for writes: set the Worker
variable `WRITES` to `off` in the Cloudflare dashboard. Recommended extra fence (free): a Cloudflare WAF rate-limiting
rule on `/api/*`, and a billing usage notification.

## Product decisions (Dec 2026, by Jay)

- Free alpha. No paywall or checkout. First 100 founding members free for life. Optional "support" link only.
  Planned prices shown: AU$349 per AKT cycle, AU$449 StAMPS. Pre-order buttons only count interest.
- Launch scope: AKT + StAMPS. "Lean launch, crowd later": no user-written questions or recall debriefs.
- Exam check-in timing: per-domain self-rating only before the exam (12 to 14 Jan 2027). After the exam
  (16 to 20 Jan) only study-process dropdowns, the Sean Ellis question and "keep account for resit". Opt-in
  pass/fail and score band from 1 March 2027. Nothing per-domain after the exam. No free text after the exam.
- Moat: readiness score frozen before the exam (versioned model `r1` in `src/js/calibration.js`), opt-in outcome
  linking, public calibration report (pass rate by readiness band, Brier vs 81% base rate, AUC, k >= 20 per band).
  Contributors get a personal post-mortem, not cash. Success test: >= 150 linked results, >= 20 fails,
  AUC >= 0.70, Brier beats base rate. Until then the copy says "readiness score".
- Economics: result-email consent at sign-up, PMF survey at week 3, pre-order click counts, "Report error" on every
  item, public topic-coverage map. Full model and legal memo are private (not in this repo).
- Honest counts: never "national percentile" or "full mock". Show "n Examlet sitters" only at n >= 30.
- StAMPS (handbook v1.7, Oct 2026): 8 scenarios x 10 min, 3 questions each, 5 scored areas (rural-remote
  management x3, problem definition and systematic approach, communication and professionalism), 0 to 7, max 280.
  10 min opening reading, 5 min before each scenario. The UI is data-driven from `content/stamps/scenarios.json`.

## Growth and launch

18 Dec 2026: growth panel (7 expert agents, 2 rounds). 15 Jan AKT is a launch event, not the 100-user deadline;
target ~25 signups by 15 Jan, 100+ by 30 Apr from March resitters and 2027.2. Link #1 to 3-5 named people Tue 22 Dec
once 30-40 panel-reviewed items, prototype copy removed, auth fixed and inbox delivery tested.
Group posts only at ~60 panel-reviewed items, with admin approval. One Shadow Sitting 3-10 Jan
(opens Sun 3 Jan 2027 1 pm AEDT, closes Sun 10 Jan, results Mon 11 Jan). Plan: https://claude.ai/artifact/QE3CwJdo6t55ywPj1DDCmt ;
UX critique: /mnt/project-files/growth/ux-onboarding-critique.md (project files, not the repo).
Didn't work / avoid: recall-style copy, karma, "national percentile", "full mock", unlock-by-recruiting loops, LinkedIn.
Exam calendar for later exams: https://claude.ai/artifact/VVpq1cciNo8zi5fm3yZACK (project file /mnt/project-files/exam-calendar/README.md).

## Project map (everything outside this repo)

Private material stays out of this public repo; these links open only for Jay. Paths under `/mnt/project-files/` are
the Claude project's shared folder (cloud).

**Local materials folder.** Map Claude project files to `materials/claude-20261219/`. See its README and inventory for provenance. Older files at the parent level can differ, including the previous calendar and item bank.
It is gitignored (`materials/`): never commit it or copy its contents into tracked files, because the repo is public.

| Workstream | Status (18 Dec 2026) | Where |
| --- | --- | --- |
| Business plan and redesign | Done. Topic-intelligence pivot, free alpha, AKT first then StAMPS, AU$349/AU$449 planned. | https://claude.ai/artifact/YBXqT55bbKRUPz6dQ7wbBi |
| Original-design appraisal | Done. 2011 design scored 3.5/10; relevance loop worth keeping on our own items only. | https://claude.ai/artifact/SD32KPQvsaZYx5tbugFF9t |
| 2011 source archive | Private, Jay's PC: `C:\code\examlet\Examlet source archive` (gitignored). The 2011 survey holds respondents' personal details: never commit or quote it. | local only |
| First 100 users (growth) | Done. Plan below in "Growth and launch". | https://claude.ai/artifact/QE3CwJdo6t55ywPj1DDCmt , `/mnt/project-files/growth/ux-onboarding-critique.md` |
| Exam calendar and value formula | v0.3 (19 Dec): 2027 sittings incl. university exam periods with a willingness-to-pay formula (economics inputs are estimates). | https://claude.ai/artifact/VVpq1cciNo8zi5fm3yZACK , `/mnt/project-files/exam-calendar/` |
| Institutions and exams catalogue | Done. 28 CSVs, worldwide. Not imported yet; keep its column names if you do. | `/mnt/project-files/catalogue/` (README lists sources) |
| AKT and KFP question bank | Done. 174 reviewed items (138 AKT, 36 KFP); 138 AKT and 36 KFP live on the site. | `/mnt/project-files/question-bank/` (SCHEMA.md, AUTHOR_BRIEF.md, FIX_BRIEF.md, drafts/, fixed/) |
| StAMPS scenario bank (24 scenarios, Calder Springs) | Done. All 24 live on the site in circuits A, B and C (8 each); `check.py` rules ported to `scripts/content-check.mjs`. | `/mnt/project-files/stamps/` (BLUEPRINT.md, SCHEMA.md) |
| Economics model and legal memo | The working files were lost in a cleanup on 18 Dec. What they decided is in this repo: prices and invariants in `src/economics/pricing.mjs`, legal pages and copy rules in `content/legal/`, quality thresholds in `tests/standards.json`. Rebuild the full model only if needed. | this repo |

## Hosting decision history

1. Dec 2026 start: Cloudflare Worker + D1 (inherited from the 2011-era prototype).
2. 18 Dec: Jay chose GitHub Pages + Google Forms after past Cloudflare overage (~$800 in a month on another project from
   constant database audits).
3. 18 Dec, same hour: Jay reversed to Cloudflare to keep one stack, on hard conditions: minimal D1, no churn, no scans
   or audits or crons, enforced budgets and rate limits, CI that blocks quota risk. That is what is built (see Rules 1).

## Infrastructure state (18 Dec 2026)

- GitHub: public repo. Squash merges only, auto-merge on, branches deleted after merge. Ruleset "main protection"
  (id 29901292): no deletion or force-push, PR required (0 approvals, conversations resolved, squash only), required
  check `ci_result`, no bypass. GitHub also switched on "require extra approval for unattributed changes"; if an agent PR
  waits for an approval it doesn't need, turn that option off in the ruleset.
- Secrets: `CLOUDFLARE_ACCOUNT_ID` set. `CLOUDFLARE_API_TOKEN` set 18 Dec (token "examlet-github-deploy": examlet.com zone routes/DNS/zone read, account D1 + Workers). `GEMINI_API_KEY` is unused
  since the Gemini review workflow was removed; delete it if nothing else needs it. Optional Worker secrets to enable Google login: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET` (32+ chars, random hex) set on the `examlet` Worker via Wrangler or the Cloudflare dashboard.
- Review bots (account-wide on all of Jay's repos, set 18 Dec): Codex, CodeRabbit (retry workflow), Sourcery (out of
  free lines until 6 Jan 2027), Copilot (Jay's Copilot Pro: auto-review once when a PR opens, Lite effort, no re-review
  on pushes or drafts; credits exhausted until 1 Jan). Gemini Code Assist is not used: the GitHub app now needs a paid
  Google Cloud project. Never pay for review capacity without Jay's yes.
- IDE agents (never Antigravity) as reviewer: when Jay asks, read each open PR's diff, check it against this file,
  AGENTS.md and the cost guard, and post one review comment ending with the tool's attribution. Don't review unasked.
- Cloudflare: one account; the examlet.com zone is active there. Apex A and www CNAME are proxied legacy records
  that the Worker routes sit on top of; mail CNAMEs point at secureserver.net. Cloudflare's Claude Code plugin (`cloudflare@cloudflare`) is installed on Jay's laptop.
- From the Claude cloud container, GitHub repo settings and Actions secrets writes are blocked; do them from Jay's PC.

## Roadmap

The phased plan, gates and backlog are in `docs/ROADMAP.md` (v1 proposal on this branch). Done so far:

- [x] Rebuild (PR 4), deploy pipeline, `CLOUDFLARE_API_TOKEN` secret, zone routes.
- [x] Full reviewed bank live: 138 AKT, 36 KFP (`/kfp`), 24 StAMPS scenarios in circuits A, B and C.
- [x] Google login built (PR 19); off until Worker secrets are set.
- [ ] Before link #1: inbox delivery tested; Google login secrets set.
- [ ] Email delivery for founding confirmations (free tier only, after first users).
- [ ] After results (1 Mar 2027): publish the calibration report; run the success test.

## What worked, what didn't

- Worked: static pages + tiny counter API; tests that read thresholds from one JSON file; copy rules as regex in CI.
- Didn't: the 2011-era karma/recall model (legal and integrity risk); Google Forms backend (Jay reverted to Cloudflare
  for one stack); GitHub Pages (no security headers).
- Gotcha: `practice.js` once shadowed `window.history`; browser tests caught it. Wait for the question stem before
  pressing keys in tests.

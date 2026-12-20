# Examlet handoff (read this first, whatever AI or editor you are)

This is the single source of truth for anyone continuing Examlet: Claude, Codex, Cursor, Grok, Copilot, Google
Antigravity, any other AI, or a human. Read it before you start. Update it, and add one line to
`docs/PROGRESS_LOG.md`, before you finish. Owner: Jay (GitHub `yanniedog`, Hobart time).

<!-- BANNER:start -->
| | |
| --- | --- |
| **Phase** | P0, launch window (19 Dec 2026 to 17 Jan 2027). AKT 2027.1 is Fri 15 Jan, KFP Sat 16 Jan. |
| **Top 3 now** | 1. Clickable source links in every "About this question/scenario" panel (P0.2). 2. Grow the AKT bank through the AI panel pipeline, with a sealed 50-item Shadow pool (P0.4). 3. Launch operations: Google login secrets, inbox test, link #1, Shadow Sitting 3 to 10 Jan (P0.12). |
| **Governance status** | DRAFT. `docs/RULEBOOK.md` and `docs/ROADMAP.md` are v0 drafts from a 4-agent planning panel. Their final structure is still to be set by the expert planning panel and the independent review committee (see "Governance still to finish"). Follow them as written until then. |
| **Updated** | 2026-12-19 by Claude, handing over to Codex. |
<!-- BANNER:end -->

USMLE study guide (21 December 2026). Added an independent blueprint-led study option for Step 1, Step 2 CK and Step 3. Region and discipline are metadata, not eligibility limits. This route does not include a question bank or forecast. The Australian pilot and routes stay unchanged.

Study interface (20 Dec 2026). The home page starts with five untimed questions. The shared theme covers navigation, practice, feedback, forms and reports. See [study screens](docs/brand/study/).

Branding (20 Dec 2026). The stepped rabbit and name use Jaffa orange on chocolate in both themes. See [the identity guide](docs/BRAND.md) for the header and icon variants.

Source links (20 Dec 2026). The About panels keep full citation labels. Only direct HTTPS paths
without credentials open in a new tab, with the referrer suppressed. P0.2 still needs direct
references for homepage-only and missing links. Check those against the publisher before linking.

AKT learner path (21 Dec 2026). Timed rehearsal and the Shadow Sitting now link to the optional RACGP preparation check-in, with the existing survey dates. The check-in links back to AKT practice. This changes navigation only: Google access, survey questions and score publication are unchanged. Verify the browser journey locally without submitting a real score or feedback.

KFP progress (20 Dec 2026). Each history update saves the set start time with the score so replaying that case can skip a completed write. Resume and Finish retry pending answers. Results offer Retry saving if history remains pending. Web Locks serialize history updates where available. Older browsers retain single-tab saves without cross-tab serialization.

Older sessions may have a recorded flag without a matching write. Aggregate history cannot distinguish a missed write from a previous attempt or a deliberate reset. Preserve ambiguous flags without reconstructing attempts.

KFP recovery checks (20 Dec 2026). A failed replacement keeps the exact previous session in memory for comparison. If another tab changes that session, return to the current hub. Chrome under quota pressure verified continued practice with a real session from 83c1e00 and recovery after space became available. A separate run saved the session while history failed, then confirmed one history entry after two resumes.

AKT practice progress (#76, extracted from #36 and #49). The daily plan loads independently of the account check and updates after practice in another tab. When the last due task disappears, keyboard focus follows the completion message. Concurrent writes to history remain a separate #67 issue. Shadow reservations and release timing remain separate.

Account maintenance (20 Dec 2026). The #72 revision of #46 shares src/account.html between /login and /founding. Sign-in reads the destination at click time. The View free membership form link and /founding return to membership, and Back restores the practice destination. A stalled account lookup shows Try again after ten seconds. Retry refreshes the header and account together. The newest lookup takes precedence. Joining still requires separate consent and submission. After state validation, cancelled sign-in retains the destination for retry under [ADR-0012](docs/decisions/ADR-0012-account-retry.md). The offline account checks use the unconfigured Worker and both built pages. Keep release on hold pending live sign-in verification.

AKT review coverage (20 Dec 2026). #74 landed as ac95baa. The exam review test checks every published option against its source after submission. This covers presentation only. The separate #35 stack remains intact.

AKT storage (20 Dec 2026). When a session or history write fails, practice and review remain available with a visible warning. Readiness reflects saved answers. This isolates the warning from #69. Automatic replay, cross-tab write coordination and evidence policy remain separate.

## CodeRabbit advisory reviews, 20 December 2026

[ADR-0011](docs/decisions/ADR-0011-coderabbit-advisory.md) records the owner decision for Examlet only.
Request reviews manually within verified free quota. After a rate limit, wait for the quota to reset
and decide whether another review is needed. Never retry automatically or spend credits.
CI and substantive feedback review still apply before squash merge.

Account and practice update. #72 and #74 landed by squash after CI and feedback review. Signed-in Google completion still needs separate verification. #45, #54, #67 and #69 are stacked changes under review. Keep #27 and its dependants intact.

## Jay's instructions (the brief, in his words where it matters)

These are Jay's standing instructions collected from every project conversation up to 19 Dec 2026. They outrank
anything else in this repo except a newer instruction from Jay himself.

### Who and what

- Examlet (examlet.com) is developed by Jay's company **EyeX Pty Ltd, ACN 669 458 306** ("EyeX": capital E, y, e,
  capital X). ABN Lookup (checked 19 Dec) shows no ABN registered for it (the derived ABN 79 669 458 306 is not
  registered). So the footer and legal pages name EyeX Pty Ltd with its ACN and keep "ABN pending registration"
  (`content/site.json` `entity_name`, `abn`; the footer test requires the text "ABN"). Not yet done in the code.
- Original idea: Jay and Gary (~2011 to 2014). Original design archive is private on Jay's PC.
- The problem Jay wants solved: trainees (ACRRM, RACGP and everywhere else) still can't reliably find good past or
  practice questions; colleges recycle old papers and the real exam looks nothing like them.

### How to work

1. **Lean as hell.** Zero or near-zero spend until the site earns revenue: Cloudflare (D1, Workers), LLM tokens in
   threads, PR reviews and the product, and every other service. Jay was once billed ~$800 in a month by constant
   database audits on another project. No crons, polling, scans or audits. More budget only after money comes in.
2. **GitHub PR pathway only.** Every change goes through a PR with bot reviews (Codex, CodeRabbit on request, Sourcery, Copilot).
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
protocols and standards. Until the governance CI exists, Antigravity is on **probation**:

- Small UI or test PRs only, on an `antigravity/` branch, at most ~300 changed lines.
- Never touch `content/**`, `tests/standards.json`, `tests/unit/cost-guard.test.mjs`, `content/legal/**`,
  `scripts/content-check.mjs`, `src/worker/**`, `migrations/**`, `wrangler.toml`, `.github/**`, this file's rules
  sections, `docs/RULEBOOK.md` or `docs/ROADMAP.md` phases.
- Every UI PR includes before and after screenshots at 375 and 1280 px.
- No auto-merge: another tool (Claude or Codex) reviews and merges.
- No clinical or question content from Antigravity, ever, unless it comes from the reviewed panel pipeline.

## Rules for every AI tool

The draft `docs/RULEBOOK.md` holds the full standards with rule ids (`RB-x.y`). The short version:

1. Read this file, then `docs/ROADMAP.md` (current phase) and `docs/RULEBOOK.md` §0 plus the sections for your change.
2. Work on one roadmap item per PR (`P<phase>.<n>`, or `M` for a small fix). Name it in the PR body. Don't fix
   unrelated things in the same PR; note them in the PR or the roadmap backlog.
3. Branch prefix names your tool: `claude/`, `codex/`, `cursor/`, `grok/`, `copilot/`, `antigravity/`, `jay/`.
   PR body starts with `Agent: <tool>/<model>` and `Roadmap: <id>`.
4. Never change thresholds in `tests/standards.json` (either direction) without saying why and quoting the measured
   baseline. Never set a threshold the shipped content can't meet.
5. Content changes only through the AI panel pipeline (author, 3+ independent reviewers, chair, fix, final audit),
   with the review summary in the PR. No wholesale bank replacements. Bank sizes never shrink without a reason in an ADR.
6. Big decisions (rules, protected files, cost, legal, pricing, exams in scope) go in an ADR in `docs/decisions/`
   (template to be added), reviewed by at least two other agents; Jay can veto anything.
7. No "done" claims without evidence (test output, CI link, screenshot).
8. Stay on the roadmap. Don't spend sessions polishing minutiae while the phase's top 3 wait.

## Governance still to finish (paused 19 Dec 2026 at Jay's request)

Jay asked for (19 Dec): a hyper-multidimensional **planning panel** of expert agents that writes a watertight phased
roadmap and a rulebook; a separate **independent review committee** (experts in what users engage with, trust and
return to; impartial, did not author the work) that appraises every phase and feeds guidance back so the plan can
change; phase gates with battle testing; anti-drift mechanics; and guardrails that bind every LLM. Status:

- [x] Planning panel round 1 (strategy and economics, engagement and learning science, content standards,
      engineering and multi-LLM governance). Outputs folded into `docs/ROADMAP.md` and `docs/RULEBOOK.md` (v0 drafts).
- [ ] Add to the drafts: anti-boilerplate design and minimal text as central rules; the Android app, the university
      past-question expansion and the bigger exam calendar as roadmap phases; the new legal question (public past
      papers) for the AI legal committee.
- [ ] Independent review committee contests the drafts; planners answer every finding (accept with change, or reject
      with reason). Write the result to `docs/reviews/`.
- [ ] Adopt v1 by ADR-0001. Build the enforcement the rulebook marks [CI] but that does not exist yet:
      `scripts/governance/check-pr.mjs` inside the `ci_result` job (branch prefix and tier, roadmap id, PR fields,
      size limits, protected paths need an ADR, threshold changes need an ADR, progress-log line, banned "done"
      claims), `docs/governance/trust.json` read from `main`, `content/provenance/ledger.json` (hash of every shipped
      item plus its review record), `.github/pull_request_template.md`, copy lint for slop and emoji, pointer files
      (`GEMINI.md`, `.agents/rules/`, `.cursor/rules/`, `.github/copilot-instructions.md`) that only point to
      `AGENTS.md`, and the auto-merge allowlist with `antigravity/` left out.
- Panel findings worth acting on now (verified in the code 19 Dec): source links and AKT `option_notes` fixed by
  `claude/sources-notes` (sources render as https links in every About panel; "Why each option" shows on AKT);
  26 of 90 StAMPS sources lack a URL and 73 lack an accessed date; `stamps-020` uses "frusemide" (TGA name: furosemide);
  readiness counts repeat attempts; the Shadow Sitting draws from the practice pool; iOS Safari deletes localStorage
  after 7 idle days, which would wipe a resitter's progress; the bank (138 AKT) runs out in about a week of daily use.
- Open questions for the review committee: how much of the roadmap's commercial detail (gates with revenue targets,
  spend steps) should live in this public repo versus the private project files (prices are already public on
  `/pricing`); whether public errata statistics conflict with Jay's "keep validation copy off the front end" rule
  (P0.13 was dropped for that reason); the auto-merge workflow still accepts `agent/`, `feat/` and `fix/` and needs
  updating to the tier rules (protected path, so its own PR).
- Strategy panel recommendations that need **Jay's decision** (not yet made): open a refundable 2027.2 pre-sale in
  April 2027 instead of waiting for 100 WAU and 40% Sean Ellis; expansion order ACRRM MCQ, then RACGP CCE, then AMC;
  calibration moat realistic only after 2028.1 results.

## Other paused workstreams (19 Dec 2026)

Jay paused all project threads so Codex can take over while Claude's tokens renew. Paths under `/mnt/project-files/`
are mirrored on Jay's PC under `materials/` (copied 18 Dec; newer files may only be in the cloud folder).

| Workstream | State at pause | Where | Next |
| --- | --- | --- | --- |
| Site build | No open PRs. PRs 21 and 22 merged: main has 138 AKT, 36 KFP, 24 StAMPS live. | this repo | P0 top 3 above; Jay's redesign feedback (intro, marketing style, minimal text) not started. |
| Android app | Design v0 done 19 Dec by a 3-agent committee: PWA + Trusted Web Activity on Google Play, "answer sheet" question screen, Desk/Shelf/You structure, ~70% less copy, paper-and-ink look. | `docs/android/README.md` (decision, build order, Jay's asks) + committee reports in `docs/android/` | Next: P-A.1 manifest and P-A.2 service worker (zero cost). Needs Jay: US$25 Play fee (before P-A.6, for internal testing), ABN, package name `com.examlet.app`, OK on the look. |
| University past-question bank | Plan only. Pilot: accounting, economics, finance. Blind rewrite process (original Examlet version of each publicly available past question, with source context: institution, unit, year). | `/mnt/project-files/uni-bank/BRIEF.md` | AI legal committee ruling on public past papers; pilot. **Copy-rule conflict:** `content/legal/guards.json` bans "past papers" site-wide. Keep that ban for RACGP/ACRRM; university content needs its own scoped exception, added by ADR. |
| Exam calendar | v0.3 (19 Dec 2026): professional sittings plus university exam periods for 2027; counts and verification status are in the project-files README. | https://claude.ai/artifact/VVpq1cciNo8zi5fm3yZACK , `/mnt/project-files/exam-calendar/` (README, `scripts/build.py` + `economics.py`; rebuild with `python3 -I scripts/build.py <folder>`) | Subject-level dates from public per-unit timetables released 4-8 weeks before each period; remaining universities and gaps listed in the README; refresh RACGP 2027.2 and CCE dates; add RANZCP, RCPA, RNZCGP and the UK royal colleges. |
| Catalogue | 28 CSVs + xlsx of institutions, exams and subjects worldwide. | `/mnt/project-files/catalogue/` | Per-university subject lists; UK (HESA blocks automated access). |

## Operational notes (from the 18 to 19 Dec build)

1. **PR #4** (`claude/project-thread-f4eqlo`) holds the whole rebuild. Auto-merge (squash) is on; it lands when
   `ci_result` passes. If it is still open: check its checks and review threads, fix, push, resolve. Never weaken a test.
   If it waits for an approval it doesn't need, turn off "require extra approval for unattributed changes" in ruleset 29901292.
2. **Deploy:** Jay adds repo secret `CLOUDFLARE_API_TOKEN` (Workers Scripts edit, D1 edit, Workers Routes edit on
   examlet.com). Then re-run the Deploy workflow on main and check https://examlet.com/api/health.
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
   `materials\question-bank\` and `materials\stamps\` (see "Local materials folder" below). Map new bank items into the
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
   wait for review bots). All review conversations must be resolved. Squash merge only. Agent branches
   (`claude/`, `codex/`, `cursor/`, `agent/`, `feat/`, `fix/`) get squash auto-merge. `main` deploys to examlet.com.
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
| CI/CD | `.github/workflows/` | `ci.yml` (ci_result), `pr-auto-merge.yml`, `deploy.yml` (tests again, then deploy), manual CodeRabbit requests only. |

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

**Local materials folder:** a full copy of that folder, plus Markdown exports of the business plan, design appraisal and
growth plan docs, is at `C:\code\examlet\materials\` on Jay's PC (copied 18 Dec 2026). Codex, Cursor and
other local tools read it there; `materials/README.md` indexes it. Map `/mnt/project-files/X` below to `materials/X`.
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
- Review bots (account-wide on all of Jay's repos, set 18 Dec): Codex, CodeRabbit (manual only for Examlet), Sourcery (out of
  free lines until 6 Jan 2027), Copilot (Jay's Copilot Pro: auto-review once when a PR opens, Lite effort, no re-review
  on pushes or drafts; credits exhausted until 1 Jan). Gemini Code Assist is not used: the GitHub app now needs a paid
  Google Cloud project. Never pay for review capacity without Jay's yes.
- IDE agents (never Antigravity) as reviewer: when Jay asks, read each open PR's diff, check it against this file,
  AGENTS.md and the cost guard, and post one review comment ending with the tool's attribution. Don't review unasked.
- Cloudflare: one account; the examlet.com zone is active there. Apex A and www CNAME are proxied legacy records
  that the Worker routes sit on top of; mail CNAMEs point at secureserver.net. Cloudflare's Claude Code plugin (`cloudflare@cloudflare`) is installed on Jay's laptop.
- From the Claude cloud container, GitHub repo settings and Actions secrets writes are blocked; do them from Jay's PC.

## Roadmap

The phased plan, gates and backlog are in `docs/ROADMAP.md` (v0 draft). Done so far:

- [x] Rebuild (PR 4), deploy pipeline, `CLOUDFLARE_API_TOKEN` secret, zone routes.
- [x] Full reviewed bank live: 138 AKT, 36 KFP (`/kfp`), 24 StAMPS scenarios in circuits A, B and C.
- [x] Google login built (PR 19); off until Worker secrets are set.
- [ ] Before link #1: inbox delivery tested; Google login secrets set.
- [ ] Email delivery for founding confirmations (free tier only, after first users).
- [ ] After results (1 Mar 2027): publish the calibration report; run the success test.

## What worked, what didn't

- Shadow Sitting (#32, personal results only). The score appears first. Onward navigation waits for any score submission. Comparison status times out after five seconds without blocking review.
  Public distribution timing, caching and duplicate submissions remain separate decisions.
- Worked: static pages + tiny counter API; tests that read thresholds from one JSON file; copy rules as regex in CI.
- Didn't: the 2011-era karma/recall model (legal and integrity risk); Google Forms backend (Jay reverted to Cloudflare
  for one stack); GitHub Pages (no security headers).
- Gotcha: `practice.js` once shadowed `window.history`; browser tests caught it. Wait for the question stem before
  pressing keys in tests.

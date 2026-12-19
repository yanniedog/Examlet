# Examlet handoff (read this first, whatever AI or editor you are)

> **Do not use Google Antigravity on this repo (Jay, 19 Dec 2026).** Its PRs 9 to 12 were reverted in full: Jay does not

> **Review rule (Jay, 19 Dec 2026).** No human in the loop and no public caveats. Every item and scenario is checked by a panel of AI expert reviewer agents in clinician roles (plus examiner, educator, legal) until it is robust, and only `reviewed` content ships (the content check enforces it). Keep all review/validation copy off the front end: no badges; sources, the panel note and last-reviewed date sit only in a collapsed "About this question/scenario" link, plus the policy text in terms and integrity. Never show "clinician review pending", "in progress", "needs verification" or similar labels, and never claim a named human reviewed anything.
> trust AI-generated clinical or question content from it, and its front-end changes made the site look unfinished.
> Any clinical or question content must come from the reviewed bank in the project files, never be generated ad hoc.


This is the single source of truth for anyone continuing Examlet: Claude, Codex, Cursor, Antigravity or a human.
Keep it current. Append one line per working session to `docs/PROGRESS_LOG.md`.

## Takeover: start here (18 Dec 2026, handed from Claude to Google Antigravity)

1. **PR #4** (`claude/project-thread-f4eqlo`) holds the whole rebuild. Auto-merge (squash) is on; it lands when
   `ci_result` passes. If it is still open: check its checks and review threads, fix, push, resolve. Never weaken a test.
   If it waits for an approval it doesn't need, turn off "require extra approval for unattributed changes" in ruleset 29901292.
2. **Deploy:** Jay adds repo secret `CLOUDFLARE_API_TOKEN` (Workers Scripts edit, D1 edit, Workers Routes edit on
   examlet.com). Then re-run the Deploy workflow on main and check https://examlet.com/api/health.
3. **DNS:** the Worker uses zone routes `examlet.com/*` and `www.examlet.com/*` over the existing proxied apex A record
   (old host 210.18.194.13) and www CNAME. Leave those records proxied; deleting or un-proxying them takes the site down.
   Keep any MX/TXT records.
4. **Question bank status:** `/mnt/project-files/question-bank/racgp-akt-kfp.v1.json` has 74 reviewed items (50 AKT,
   24 select-n KFP), 0 validator errors, `unit_id` on each (new unit `haematology` must be added to `content/akt/units.json`).
   `pending-fix.json` holds 96 drafts still to fix (79 of the current `akt-00NN` items, 17 women/children, 6 short-answer
   KFPs not yet converted); 18 near-duplicates were cut (`reviews/chair-kills.json`). Finish steps: `question-bank/STATUS.md`.
   Lessons: few fixers at once (web fetches are rate-limited); the "key is the longest option" cue is the main flaw.
5. **StAMPS bank status:** 24 original scenarios in `/mnt/project-files/stamps/stamps-scenarios.json` (circuits A, B, C;
   5 rating areas; places Calder Springs, Yellowbox Creek, Tanners Well, CDAHS, replacing the Wattle Creek preview).
   11 are `reviewed` (shown as "Reviewed by the Examlet expert panel"); 13 are `draft` with `open_issues`:
   don't show them. Still to revise against `bundles/`: 001, 002, 003, 006, 009, 011, 012, 015, 017, 018, 019, 022
   (001 has a critical error: tenecteplase age cut-off must be 75+), review the new 021 (melanoma), then a
   final AI expert-panel pass (no human sign-off step). Rulings: `RULINGS.md`; status: `STATUS.md`.
   Live on the site since 19 Dec: the 11 reviewed ones (setting profile is split into `summary` + `profile_points`,
   `critical_errors` shown as `pitfalls`); add more by status, never drafts.
6. **Content swap:** the reviewed AKT/KFP bank and the 24-scenario StAMPS bank are now on Jay's PC in
   `materials\question-bank\` and `materials\stamps\` (see "Local materials folder" below). Map them into the existing
   schemas (`content/akt/items.json`, `content/stamps/scenarios.json`), keep the bank's own ids (`akt-<subject>-NNN`, `kfp-...`; the Worker's ITEM_ID regex accepts them), run `npm test`, then set
   `tests/standards.json` `content.long_key_cue_max_fraction` to 0.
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

**Local materials folder:** a full copy of that folder, plus Markdown exports of the business plan, design appraisal and
growth plan docs, is at `C:\code\examlet\materials\` on Jay's PC (copied 18 Dec 2026). Antigravity, Codex, Cursor and
other local tools read it there; `materials/README.md` indexes it. Map `/mnt/project-files/X` below to `materials/X`.
It is gitignored (`materials/`): never commit it or copy its contents into tracked files, because the repo is public.

| Workstream | Status (18 Dec 2026) | Where |
| --- | --- | --- |
| Business plan and redesign | Done. Topic-intelligence pivot, free alpha, AKT first then StAMPS, AU$349/AU$449 planned. | https://claude.ai/artifact/YBXqT55bbKRUPz6dQ7wbBi |
| Original-design appraisal | Done. 2011 design scored 3.5/10; relevance loop worth keeping on our own items only. | https://claude.ai/artifact/SD32KPQvsaZYx5tbugFF9t |
| 2011 source archive | Private, Jay's PC: `C:\code\examlet\Examlet source archive` (gitignored). The 2011 survey holds respondents' personal details: never commit or quote it. | local only |
| First 100 users (growth) | Done. Plan below in "Growth and launch". | https://claude.ai/artifact/QE3CwJdo6t55ywPj1DDCmt , `/mnt/project-files/growth/ux-onboarding-critique.md` |
| Exam calendar and value formula | Done. 142 sittings in 2027 with a willingness-to-pay formula (economics inputs are estimates). | https://claude.ai/artifact/VVpq1cciNo8zi5fm3yZACK , `/mnt/project-files/exam-calendar/` |
| Institutions and exams catalogue | Done. 28 CSVs, worldwide. Not imported yet; keep its column names if you do. | `/mnt/project-files/catalogue/` (README lists sources) |
| AKT and KFP question bank | In progress, paused on a usage limit. Drafts, reviews and fixed items (long-key cue fixed, free sources, no real town names). | `/mnt/project-files/question-bank/` (SCHEMA.md, AUTHOR_BRIEF.md, FIX_BRIEF.md, drafts/, fixed/) |
| StAMPS scenario bank (24 scenarios, Calder Springs) | In progress, paused on a usage limit. Blueprint and schema written. | `/mnt/project-files/stamps/` (BLUEPRINT.md, SCHEMA.md) |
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
- Antigravity (and any IDE agent) as reviewer: when Jay asks, read each open PR's diff, check it against this file,
  AGENTS.md and the cost guard, and post one review comment ending with the tool's attribution. Don't review unasked.
- Cloudflare: one account; the examlet.com zone is active there. Apex A and www CNAME are proxied legacy records
  that the Worker routes sit on top of; mail CNAMEs point at secureserver.net. Cloudflare's Claude Code plugin (`cloudflare@cloudflare`) is installed on Jay's laptop.
- From the Claude cloud container, GitHub repo settings and Actions secrets writes are blocked; do them from Jay's PC.

## Roadmap

- [x] `CLOUDFLARE_API_TOKEN` secret added; DNS clash avoided with zone routes (see step 3).
- [ ] Before link #1 (target Tue 22 Dec): inbox delivery tested.
- [ ] Replace `content/akt/items.json` with the reviewed bank from the question-bank work (keep the bank's own ids),
      then lower `tests/standards.json` `content.long_key_cue_max_fraction` from 0.35 to 0.
- [x] KFP practice at `/kfp` (linked from `/akt`): the 24 reviewed select-n cases in `content/kfp/items.json` (bank ids,
      validated in `scripts/content-check.mjs`), select up to N, check, answer and explanation, progress in localStorage.
- [ ] Add the 12 newer reviewed KFP cases now in the bank (`kfp-wom-001` ... `kfp-eme-101`).
- [x] Replace the Wattle Creek preview with the 11 reviewed Calder Springs scenarios (circuit A of 8, 3 more as extras).
- [ ] Add the other 13 Calder Springs scenarios once each passes the AI expert panel (circuits B and C).
- [ ] Email delivery for founding confirmations (free tier only, after first users).
- [ ] After results (1 Mar 2027): publish the calibration report; run the success test.

## What worked, what didn't

- Worked: static pages + tiny counter API; tests that read thresholds from one JSON file; copy rules as regex in CI.
- Didn't: the 2011-era karma/recall model (legal and integrity risk); Google Forms backend (Jay reverted to Cloudflare
  for one stack); GitHub Pages (no security headers).
- Gotcha: `practice.js` once shadowed `window.history`; browser tests caught it. Wait for the question stem before
  pressing keys in tests.

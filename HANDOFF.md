# Examlet handoff (read this first, whatever AI or editor you are)

This is the single source of truth for anyone continuing Examlet: Claude, Codex, Cursor, Antigravity or a human.
Keep it current. Append one line per working session to `docs/PROGRESS_LOG.md`.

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
| API | `src/worker/` | `/api/e` (POST event), `/api/stats` (public counts, edge-cached 5 min), `/api/health`. |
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

`deploy.yml` runs on every push to `main`: full tests, then finds or creates the D1 database (Oceania), applies
migrations, `wrangler deploy` (custom domains examlet.com and www), smoke test. It needs two repo secrets set once by Jay:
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
once 30-40 second-checked items, honest Review pending, prototype copy removed, auth fixed and inbox delivery tested.
Group posts only at ~60 checked items plus a named FRACGP reviewer, with admin approval. One Shadow Sitting 3-10 Jan
(opens Sun 3 Jan 2027 1 pm AEDT, closes Sun 10 Jan, results Mon 11 Jan). Plan: https://claude.ai/artifact/QE3CwJdo6t55ywPj1DDCmt ;
UX critique: /mnt/project-files/growth/ux-onboarding-critique.md (project files, not the repo).
Didn't work / avoid: recall-style copy, karma, "national percentile", "full mock", unlock-by-recruiting loops, LinkedIn.
Exam calendar for later exams: https://claude.ai/artifact/VVpq1cciNo8zi5fm3yZACK (project file /mnt/project-files/exam-calendar/README.md).

## Roadmap

- [ ] Jay: add the two Cloudflare secrets so `main` deploys; confirm examlet.com DNS has no records that clash.
- [ ] Replace `content/akt/items.json` with the reviewed bank from the question-bank work (keep `akt-00NN` ids),
      then lower `tests/standards.json` `content.long_key_cue_max_fraction` from 0.35 to 0.
- [ ] Replace the Wattle Creek StAMPS preview circuit with the 24-scenario Calder Springs set when delivered.
- [ ] Named FRACGP reviewer; flip items from `draft` to reviewed (validator then requires `reviewers`).
- [ ] Email delivery for founding confirmations (free tier only, after first users).
- [ ] After results (1 Mar 2027): publish the calibration report; run the success test.

## What worked, what didn't

- Worked: static pages + tiny counter API; tests that read thresholds from one JSON file; copy rules as regex in CI.
- Didn't: the 2011-era karma/recall model (legal and integrity risk); Google Forms backend (Jay reverted to Cloudflare
  for one stack); GitHub Pages (no security headers).
- Gotcha: `practice.js` once shadowed `window.history`; browser tests caught it. Wait for the question stem before
  pressing keys in tests.

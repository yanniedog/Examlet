# Examlet handoff (read this first, whatever AI or editor you are)

This is the single source of truth for anyone continuing Examlet: Claude, Codex, Cursor, Antigravity or a human.
Keep it current. Append one line per working session to `docs/PROGRESS_LOG.md`.

## Current state & remaining human items (updated 19 Dec 2026)

### Completed & live

- **PRs #4–#11 merged into `main`** and auto-deploying via `.github/workflows/deploy.yml` + `deploy-after-automerge.yml`.
- **GitHub & Cloudflare infra:** Ruleset `29901292` updated (`require_extra_approval_for_unattributed_changes: false`); unused `GEMINI_API_KEY` secret deleted; merged legacy branches pruned. Cloudflare zone `examlet.com` has Free-plan `http_ratelimit` rule on `/api/*` (block >30 req/10s) and DNS `examlet.com` SPF (`v=spf1 include:_spf.google.com ~all`) + `_dmarc.examlet.com` (`p=none`) TXT records alongside untouched proxied apex A, www CNAME, verification TXT, and 5 Google MX records.
- **Question bank (`content/akt/items.json`, `content/akt/units.json`):** `140` AI-reviewed `racgp-akt` SBA items live across all `21` curriculum units (including `haematology`), preserving surviving `akt-00NN` IDs (with `akt-0073` retired and its tinea capitis replacement at `akt-0159`) and adding `akt-0101`..`akt-0158`. `tests/standards.json` `content.long_key_cue_max_fraction` ratcheted to `0`. Private master bank `materials/question-bank/racgp-akt-kfp.v1.json` holds `176` validated items (`140` AKT SBA + `36` KFP `select-n`, `0` `validate.py` errors, `pending-fix.json` empty).
- **StAMPS bank (`content/stamps/scenarios.json`):** All `24` original Calder Springs scenarios (`stamps-001`..`stamps-024`, Circuits A/B/C, 5 rating areas, Yellowbox Creek / Tanners Well / CDAHS) live behind `"AI-reviewed, clinician review pending"`, with `"Report an error"`, ACRRM denylist & markup checks in `scripts/content-check.mjs`, and `materials/stamps/stamps-scenarios.json` passing `check.py` (`0` drafts).
- **Legal & UX sync:** `terms.md`, `privacy.md`, and `integrity.md` synced with the 18 Dec check-in timing (pre-exam domain self-rating 12–14 Jan only; post-exam study-process survey 16–20 Jan; outcome report from 1 Mar) and `results_email`; clickable HTTPS source links, 3-tier honest review badges, and stale saved-session / retired-ID `renderHub` guards in `src/js/practice.js`.

### Remaining human / future items for Jay

- [ ] Generate Google Workspace DKIM key in Admin Console, add `google._domainkey` TXT record on Cloudflare DNS, and test `hello@examlet.com` delivery to Gmail, Outlook, and a state health inbox.
- [ ] Manual one-time check of ACRRM's published StAMPS community profile against Calder Springs, Ellery, Yellowbox Creek, and Tanners Well place names (add any clashes to `scripts/content-check.mjs` `DENY_TOWNS`).
- [ ] Named clinician sign-off: FRACGP reviewer for AKT items (`status` -> `reviewed`, populate `reviewers`); rural generalist + Aboriginal health clinician for StAMPS scenarios (`human_review_needed`).
- [ ] Replace `entity_name` and `abn` placeholders in `content/site.json` once ABN is registered.
- [ ] Send Link #1 to 3–5 named registrars (target Tue 22 Dec); Shadow Sitting opens Sun 3 Jan 2027 1 pm AEDT.
- [ ] Future engineering: build KFP `select-n` practice UI (`36` reviewed KFP items are ready in `materials/question-bank/racgp-akt-kfp.v1.json`) and email delivery for founding confirmations (free tier only, after first users).

Append a line to `docs/PROGRESS_LOG.md` at the end of every session.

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
once 30-40 second-checked items, honest Review pending, prototype copy removed, auth fixed and inbox delivery tested.
Group posts only at ~60 checked items plus a named FRACGP reviewer, with admin approval. One Shadow Sitting 3-10 Jan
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

| Workstream | Status (19 Dec 2026) | Where |
| --- | --- | --- |
| Business plan and redesign | Done. Topic-intelligence pivot, free alpha, AKT first then StAMPS, AU$349/AU$449 planned. | https://claude.ai/artifact/YBXqT55bbKRUPz6dQ7wbBi |
| Original-design appraisal | Done. 2011 design scored 3.5/10; relevance loop worth keeping on our own items only. | https://claude.ai/artifact/SD32KPQvsaZYx5tbugFF9t |
| 2011 source archive | Private, Jay's PC: `C:\code\examlet\Examlet source archive` (gitignored). The 2011 survey holds respondents' personal details: never commit or quote it. | local only |
| First 100 users (growth) | Done. Plan below in "Growth and launch". | https://claude.ai/artifact/QE3CwJdo6t55ywPj1DDCmt , `/mnt/project-files/growth/ux-onboarding-critique.md` |
| Exam calendar and value formula | Done. 142 sittings in 2027 with a willingness-to-pay formula (economics inputs are estimates). | https://claude.ai/artifact/VVpq1cciNo8zi5fm3yZACK , `/mnt/project-files/exam-calendar/` |
| Institutions and exams catalogue | Done. 28 CSVs, worldwide. Not imported yet; keep its column names if you do. | `/mnt/project-files/catalogue/` (README lists sources) |
| AKT and KFP question bank | Done (AI-reviewed; human clinician sign-off pending). 176 validated items (140 AKT SBA live in `content/akt/items.json`, 36 KFP `select-n` ready); 0 `validate.py` errors, `pending-fix.json` empty. | `materials/question-bank/` (`racgp-akt-kfp.v1.json`, `SCHEMA.md`, `AUTHOR_BRIEF.md`, `FIX_BRIEF.md`, `STATUS.md`) |
| StAMPS scenario bank (24 scenarios, Calder Springs) | Done (AI-reviewed; human clinician sign-off pending). All 24 Calder Springs scenarios (`stamps-001`..`stamps-024`, Circuits A/B/C) live in `content/stamps/scenarios.json`; `check.py` passes (`0` drafts). | `materials/stamps/` (`stamps-scenarios.json`, `BLUEPRINT.md`, `SCHEMA.md`, `RULINGS.md`, `STATUS.md`) |
| Economics model and legal memo | The working files were lost in a cleanup on 18 Dec. What they decided is in this repo: prices and invariants in `src/economics/pricing.mjs`, legal pages and copy rules in `content/legal/`, quality thresholds in `tests/standards.json`. Rebuild the full model only if needed. | this repo |

## Hosting decision history

1. Dec 2026 start: Cloudflare Worker + D1 (inherited from the 2011-era prototype).
2. 18 Dec: Jay chose GitHub Pages + Google Forms after past Cloudflare overage (~$800 in a month on another project from
   constant database audits).
3. 18 Dec, same hour: Jay reversed to Cloudflare to keep one stack, on hard conditions: minimal D1, no churn, no scans
   or audits or crons, enforced budgets and rate limits, CI that blocks quota risk. That is what is built (see Rules 1).

## Infrastructure state (19 Dec 2026)

- GitHub: public repo. Squash merges only, auto-merge on, branches deleted after merge. Ruleset "main protection"
  (id `29901292`): no deletion or force-push, PR required (0 approvals, conversations resolved, squash only), required
  check `ci_result`, no bypass; `require_extra_approval_for_unattributed_changes` is set to `false`. Merged legacy branches pruned.
- Secrets: `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` set (token "examlet-github-deploy": examlet.com zone routes/DNS/zone read, account D1 + Workers). Unused `GEMINI_API_KEY` secret has been deleted.
- Review bots (account-wide on all of Jay's repos, set 18 Dec): Codex, CodeRabbit (retry workflow), Sourcery (out of
  free lines until 6 Jan 2027), Copilot (Jay's Copilot Pro: auto-review once when a PR opens, Lite effort, no re-review
  on pushes or drafts; credits exhausted until 1 Jan). Gemini Code Assist is not used: the GitHub app now needs a paid
  Google Cloud project. Never pay for review capacity without Jay's yes.
- Antigravity (and any IDE agent) as reviewer: when Jay asks, read each open PR's diff, check it against this file,
  AGENTS.md and the cost guard, and post one review comment ending with the tool's attribution. Don't review unasked.
- Cloudflare: one account; the `examlet.com` zone is active there. Apex A and `www` CNAME are proxied legacy records
  that the Worker routes sit on top of; verification TXT and 5 Google MX records are untouched. Free-plan `http_ratelimit`
  rule on `/api/*` (block >30 req/10s) plus DNS `examlet.com` SPF (`v=spf1 include:_spf.google.com ~all`) and
  `_dmarc.examlet.com` (`p=none`) TXT records are configured; Google Workspace `google._domainkey` DKIM TXT record is
  still to be added. Cloudflare's Claude Code plugin (`cloudflare@cloudflare`) is installed on Jay's laptop.
- From the Claude cloud container, GitHub repo settings and Actions secrets writes are blocked; do them from Jay's PC.

## Roadmap

- [x] `CLOUDFLARE_API_TOKEN` secret added; DNS clash avoided with zone routes (PR #5); ruleset `29901292` updated (`require_extra_approval_for_unattributed_changes: false`); `GEMINI_API_KEY` deleted; merged legacy branches pruned.
- [x] Cloudflare Free-plan `http_ratelimit` rule on `/api/*` (block >30 req/10s) and `examlet.com` SPF + `_dmarc` TXT records configured.
- [x] Replaced `content/akt/items.json` with 140 AI-reviewed AKT SBA items across all 21 units (including `haematology`), and ratcheted `tests/standards.json` `content.long_key_cue_max_fraction` from `0.35` to `0`.
- [x] Replaced Wattle Creek StAMPS preview with the 24-scenario Calder Springs set (`stamps-001`..`stamps-024`, Circuits A/B/C) behind `"AI-reviewed, clinician review pending"` with `"Report an error"` and ACRRM denylist/markup checks.
- [x] Synced `terms.md`, `privacy.md`, and `integrity.md` with 18 Dec check-in timing and `results_email`; added clickable HTTPS source links, 3-tier honest review badges, and stale saved-session / retired-ID `renderHub` guards in `src/js/practice.js`.
- [ ] Generate Google Workspace DKIM key in Admin Console, add `google._domainkey` TXT record on Cloudflare DNS, and test `hello@examlet.com` delivery to Gmail, Outlook, and a state health inbox.
- [ ] Manual one-time check of ACRRM's published StAMPS community profile against Calder Springs, Ellery, Yellowbox Creek, and Tanners Well place names (add any clashes to `scripts/content-check.mjs` `DENY_TOWNS`).
- [ ] Named clinician sign-off: FRACGP reviewer for AKT items (`status` -> `reviewed`, populate `reviewers`); rural generalist + Aboriginal health clinician for StAMPS scenarios (`human_review_needed`).
- [ ] Replace `entity_name` and `abn` placeholders in `content/site.json` once ABN is registered.
- [ ] Send Link #1 to 3–5 named registrars (target Tue 22 Dec); Shadow Sitting opens Sun 3 Jan 2027 1 pm AEDT.
- [ ] Future engineering: build KFP `select-n` practice UI (`36` reviewed KFP items are ready in `materials/question-bank/racgp-akt-kfp.v1.json`) and email delivery for founding confirmations (free tier only, after first users).
- [ ] After results (1 Mar 2027): publish the calibration report; run the success test.

## What worked, what didn't

- Worked: static pages + tiny counter API; tests that read thresholds from one JSON file; copy rules as regex in CI.
- Didn't: the 2011-era karma/recall model (legal and integrity risk); Google Forms backend (Jay reverted to Cloudflare
  for one stack); GitHub Pages (no security headers).
- Gotcha: `practice.js` once shadowed `window.history`; browser tests caught it. Wait for the question stem before
  pressing keys in tests.

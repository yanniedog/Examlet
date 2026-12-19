# Progress log

One line per session, newest last: date, who, what changed, what's next.

- 2026-12-18 Claude: rebuilt Examlet from scratch (AKT + StAMPS alpha, 100 items, 8 scenarios, legal pages, Worker + capped D1, cost guard, 36 unit + 148 browser tests, CI and deploy workflows). Next: Cloudflare secrets, merge, deploy, swap in reviewed item bank.
- 2026-12-18 Claude: fixed 9 Codex findings (atomic caps, budget stops writing at cap, AEDT windows, frozen-score-only calibration, empty daily plan, circuit totals, single PMF answer, Shadow results after close, recorder stops at scoring). GitHub ruleset and squash/auto-merge live. HANDOFF now maps every workstream. Next: CLOUDFLARE_API_TOKEN, merge PR 4, deploy.
- 2026-12-18 Claude: added the takeover brief to HANDOFF.md for Google Antigravity. PR 4 on auto-merge. Next owner: Antigravity.
- 2026-12-18 StAMPS: 24 scenarios drafted, 6-reviewer critique, 20 rulings, 11 revised to reviewed; 13 drafts open (STATUS.md).
- 2026-12-18 Claude: copied all Claude project material (project files + business plan, appraisal and growth docs as Markdown) to the gitignored `materials/` folder on Jay's PC; HANDOFF points local tools there.
- 2026-12-19 Claude: reverted Antigravity PRs 9-12 (PR 14); loaded the 50 reviewed AKT items (PR 15) and the 11 reviewed Calder Springs StAMPS scenarios (one 8-scenario circuit, collapsible town profile). Next: KFP, revise the 13 StAMPS drafts.
- 2026-12-19 Claude: KFP practice at /kfp (24 reviewed select-n cases from the bank, shared item.js for the About panel and error report, unit + e2e tests incl. axe and tap targets).
- 2026-12-19 Claude: KFP practice (24 reviewed KFP items, PR 17) and design/copy polish from a designer + compliance audit; contributor cash pool set to 0. Next: load the full 174-item bank.
- 2026-12-19 Grok: fixed PR 18 review findings: check-in lede now names the later pass/fail and score-band report, four practice modes stay in 1/2/4 columns, and /akt layout no longer overflows at 320px. Next: remaining open PR reviews.
- 2026-12-19 Grok: addressed PR 17 review: corrected kfp-hae-001 topic, merged cross-tab KFP progress without overwriting checked picks, made check recording idempotent, surfaced storage and load failures, and blocked duplicate or stuck error reports. Next: remaining CI and review gates.
- 2026-12-19 Grok: merged main after PR 18 so KFP practice keeps the polished AKT hub, check-in lede and layout. Next: remaining open PR reviews.
- 2026-12-19 Antigravity: added server-side Google OAuth 2.0 (PKCE) login with stateless 60-day `HttpOnly` signed cookies, gated `/practice`, `/shadow` and `POST /api/e` `shadow` behind Google sign-in (landing preview stays open, graceful disabled state until secrets are set), updated legal docs and narrowed `cost-guard.test.mjs` to `https://oauth2.googleapis.com/token`. Next: Jay configures Google Cloud OAuth client and Worker secrets.
- 2026-12-19 Grok: merged main into Google login and fixed review findings: verify Google ID tokens, keep the five-question preview fixed, fail closed on auth errors, and handle www cookies, logout, rate limits and Shadow submit errors. Next: Jay configures Google Cloud OAuth client and Worker secrets.
- 2026-12-19 Grok: merged main after PR 19 so KFP practice keeps Google sign-in gating. Next: remaining CI on PR 17.
- 2026-12-19 Grok: finished merging Google login into KFP practice, gated /kfp the same way as full AKT practice, kept Node imports of auth.js safe, and made the tampered session-cookie test flip a real signature bit. Next: remaining CI on PR 17.
- 2026-12-19 Claude: loaded the full reviewed bank (all 138 AKT, all 36 KFP; new per-item long-key rule, key > 1.10 x longest distractor fails; bank panel evened out akt-der-003 and akt-0051), key hints follow each item's option count, 30+ answers band hint, terms/integrity copy fixes, narrow-phone hub label, HANDOFF tidy. Next: remaining 13 StAMPS scenarios.
- 2026-12-19 Grok: stopped optional UI nodes rendering as the text "null" on KFP, StAMPS and login by skipping empty children in a shared append helper. Next: ship the fix.
- 2026-12-19 Grok: merged main into the full bank branch, kept unfinished AKT/KFP sessions when retired ids drop out, and kept hub stats and About labels aligned with the current bank. Next: remaining CI on PR 21.
- 2026-12-19 Claude: all 24 StAMPS scenarios live in circuits A, B and C; check.py rules ported to content-check.
- 2026-12-19 Grok: merged main into the full StAMPS branch so circuits A-C keep the shared append helper. Next: remaining CI and review on PR 22.
- 2026-12-19 Claude (site build): paused with no open PRs after PRs 21 and 22; main has 138 AKT, 36 KFP, 24 StAMPS. ABN Lookup shows no ABN for EyeX Pty Ltd (ACN 669 458 306). Next: EyeX + ACN in footer and legal pages; redesign feedback.
- 2026-12-19 Claude [P0.1]: HANDOFF rewritten for Codex takeover with all of Jay's instructions (EyeX Pty Ltd, Android app, university past questions, bigger calendar, anti-boilerplate minimal-text design, Antigravity on probation instead of banned); draft docs/ROADMAP.md and docs/RULEBOOK.md (v0) from a 4-agent planning panel. Next: review committee, adopt v1, build governance CI, then P0 top 3.
- 2026-12-19 Claude (exam calendar): v0.3 adds university exam periods (AU, NZ, UK, IE, US, CA, Asia, Africa, Gulf) and more verified professional dates; details in the project-files README. Next: per-unit timetables when unis publish them, remaining AU unis.
- 2026-12-19 Claude (Android): 3-agent committee designed the Android app (docs/android/): PWA + TWA, answer-sheet question screen, Desk/Shelf/You, copy budgets, zero-cost PWA PRs first. Next: P-A.1 manifest, P-A.2 service worker; Jay to approve US$25 Play fee at submission.
- 2026-12-19 Codex [M]: Applied approved Option A to shared headers, icons and social cards. Next: P0.2.
- 2026-12-19 Claude [P0.2, P0.3]: Sources render as https links (new tab, noopener) on AKT, KFP and StAMPS; AKT feedback and results review show "Why each option"; footer and legal pages name EyeX Pty Ltd, ACN 669 458 306, ABN pending. StAMPS URLs left to PR 38. Next: P0.4.
- 2026-12-19 Codex [M]: Combined sign-in and founding membership on one account page. Next: Verify Google return and membership consent on mobile.
- 2026-12-20 Codex [M]: Reconciled #46 against 59611ff, retaining the source-link work and separate membership consent. Release remains on hold pending live account checks.
- 2026-12-20 Codex [M]: Replaced #72's simulated sign-in additions with offline checks of the unconfigured Worker and built consent forms. Live Google return remains unverified.
- 2026-12-20 Codex [M]: Updated #72 to follow membership navigation and bound account lookup. Four account tests passed. Chrome exercised Join free, Back and retry after a stalled local server. Live OAuth and callback failure returns remain unverified.
- 2026-12-20 Codex [M]: Shortened the founding offer and clarified that both account links open the free membership form. Live sign-in verification remains pending.
- 2026-12-20 Codex [M]: Updated #72 lookup ordering, retry, header fragment navigation and membership submission wording. The matched callback now retains the destination on retry. Next: verify live Google sign-in before rollout.
- 2026-12-20 Codex [P0.2]: Added tutor and exam reveal checks and compared every AKT review row against the published bank (#74). Next: verify current CI and review feedback before squash.
- 2026-12-19 Codex [P2]: Reconciled #70 as an ingestion hold. Next: ADR-0010 decision and independent rights review before any import.
- 2026-12-19 Codex [P2]: Checked the #71 hold against repository paths and built data. Next: keep ingestion blocked pending ADR-0010 and rights review.

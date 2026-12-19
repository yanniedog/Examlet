# Progress log

One line per session, newest last: date, who, what changed, what's next.

- 2026-12-18 Claude: rebuilt Examlet from scratch (AKT + StAMPS alpha, 100 items, 8 scenarios, legal pages, Worker + capped D1, cost guard, 36 unit + 148 browser tests, CI and deploy workflows). Next: Cloudflare secrets, merge, deploy, swap in reviewed item bank.
- 2026-12-18 Claude: fixed 9 Codex findings (atomic caps, budget stops writing at cap, AEDT windows, frozen-score-only calibration, empty daily plan, circuit totals, single PMF answer, Shadow results after close, recorder stops at scoring). GitHub ruleset and squash/auto-merge live. HANDOFF now maps every workstream. Next: CLOUDFLARE_API_TOKEN, merge PR 4, deploy.
- 2026-12-18 Claude: added the takeover brief to HANDOFF.md for Google Antigravity. PR 4 on auto-merge. Next owner: Antigravity.
- 2026-12-18 StAMPS: 24 scenarios drafted, 6-reviewer critique, 20 rulings, 11 revised to reviewed; 13 drafts open (STATUS.md).
- 2026-12-18 Claude: copied all Claude project material (project files + business plan, appraisal and growth docs as Markdown) to the gitignored `materials/` folder on Jay's PC; HANDOFF points local tools there.
- 2026-12-19 Claude: reverted Antigravity PRs 9-12 (PR 14); loaded the 50 reviewed AKT items (PR 15) and the 11 reviewed Calder Springs StAMPS scenarios (one 8-scenario circuit, collapsible town profile). Next: KFP, revise the 13 StAMPS drafts.
- 2026-12-19 Claude: KFP practice at /kfp (24 reviewed select-n cases from the bank, shared item.js for the About panel and error report, unit + e2e tests incl. axe and tap targets).
- 2026-12-19 Grok: addressed PR 17 review: corrected kfp-hae-001 topic, merged cross-tab KFP progress without overwriting checked picks, made check recording idempotent, surfaced storage and load failures, and blocked duplicate or stuck error reports. Next: remaining CI and review gates.

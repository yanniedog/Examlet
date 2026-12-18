# Progress log

One line per session, newest last: date, who, what changed, what's next.

- 2026-12-18 Claude: rebuilt Examlet from scratch (AKT + StAMPS alpha, 100 items, 8 scenarios, legal pages, Worker + capped D1, cost guard, 36 unit + 148 browser tests, CI and deploy workflows). Next: Cloudflare secrets, merge, deploy, swap in reviewed item bank.
- 2026-12-18 Claude: fixed 9 Codex findings (atomic caps, budget stops writing at cap, AEDT windows, frozen-score-only calibration, empty daily plan, circuit totals, single PMF answer, Shadow results after close, recorder stops at scoring). GitHub ruleset and squash/auto-merge live. HANDOFF now maps every workstream. Next: CLOUDFLARE_API_TOKEN, merge PR 4, deploy.
- 2026-12-18 Claude: added the takeover brief to HANDOFF.md for Google Antigravity. PR 4 on auto-merge. Next owner: Antigravity.
- 2026-12-18 StAMPS: 24 scenarios drafted, 6-reviewer critique, 20 rulings, 11 revised to reviewed; 13 drafts open (STATUS.md).
- 2026-12-18 Claude: copied all Claude project material (project files + business plan, appraisal and growth docs as Markdown) to the gitignored `materials/` folder on Jay's PC; HANDOFF points local tools there.
- 2026-12-18 Antigravity: added haematology unit, aligned legal docs with 18 Dec check-in timing, fixed meta descriptions and core.js JSDoc, added 3-tier review badges + source links + StAMPS error reporting/schema hardening/denylist/markup checks, and fixed StAMPS hub circuit spread bug. Next: merge PR and swap reviewed content banks.
- 2026-12-19 Antigravity: merged the reviewed AKT+KFP master bank (176 items: 140 AKT, 36 KFP), mapped all 140 AKT SBA items to `content/akt/items.json` across all 21 units with honest AI-review provenance, and ratcheted `long_key_cue_max_fraction` from 0.35 to 0. Next: clinician review and StAMPS scenario bank swap.
- 2026-12-19 Antigravity: assembled all 24 AI-reviewed Calder Springs StAMPS scenarios (`stamps-001`..`stamps-024`, circuits A/B/C per R5, R17 unique names verified) into private `materials/stamps/stamps-scenarios.json` (`check.py` OK) and tracked `content/stamps/scenarios.json` (`ai-reviewed`, human clinician sign-off pending). Next: human clinician sign-off.
- 2026-12-19 Antigravity: configured GitHub ruleset/branch/secret cleanup, Cloudflare SPF/DMARC and Free WAF /api/* rate limit, synced legal copy and StAMPS/AKT UI hardening (#9-#11), and updated HANDOFF.md. Next: Jay DKIM + inbox test, ACRRM profile cross-check, clinician sign-off, Link #1.

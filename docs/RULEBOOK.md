# Examlet rulebook

Version: 0.2.0 (DRAFT, 19 Dec 2026). Written from a 4-agent planning panel; not yet contested by the independent
review committee or adopted by ADR-0001 (see HANDOFF "Governance still to finish"). Follow it as written meanwhile.
Rules marked **[CI]** are enforced only where the check already exists in `tests/` or `scripts/`; the governance
checker, trust file, provenance ledger and copy lint are planned, not built.

Every tool that changes this repo follows this file: Claude, Codex, Cursor, Grok, Copilot, Google Antigravity, any
other AI, and humans. Each rule has a permanent id (`RB-x.y`). PRs, ADRs and review findings cite rules by id.
Rules marked **[CI]** are enforced by tests or by `scripts/governance/check-pr.mjs`. The rest are checked by the
review bots, the review committee (`docs/REVIEW_COMMITTEE.md`) and Jay.

Where this file and an older document disagree, this file wins. Where Jay's own words in a PR or project thread
disagree with this file, Jay wins, and the next PR records his decision in an ADR.

---

## §0 Hard rules (breaking one is a revert, whoever did it)

- **RB-0.1 Cost.** Zero additional spend until revenue. Jay's existing Cloudflare Workers Paid plan, shared with his
  other projects, is the one standing exception. No runtime LLM calls, no new paid services, no crons, scheduled jobs,
  polling, table scans, audits or backfills. Examlet stays under 10% of the included Cloudflare quota. **[CI]**
  (`tests/unit/cost-guard.test.mjs`). Spend unlocks only at the revenue steps in `docs/ROADMAP.md` §4.
- **RB-0.2 Original content only.** Every item is written new from public guidelines. Never collect, reproduce,
  retheme, adapt or invite exam recalls, past papers, practice papers, SAPTs or college exam-report examples. This
  applies to every exam until an accepted ADR, backed by the AI legal committee, scopes an exception (the proposed
  university past-question track is scoped by `docs/decisions/ADR-0002-university-past-questions.md`, for university units only).
  **[CI]** (`content/legal/guards.json`).
- **RB-0.3 No human in the loop, no public caveats.** Content is checked by panels of AI expert reviewers until it is
  robust, then ships. Never show "pending review", "needs verification", "in progress", "unverified", "AI-generated",
  badges, or claims that a named human reviewed anything. Review metadata lives only in the collapsed
  "About this question/scenario" panel. **[CI]**
- **RB-0.4 Only reviewed content ships.** Content reaches the site only with status `reviewed`, a provenance ledger
  entry and a review record (§5.6). **[CI]**
- **RB-0.5 Privacy.** Store as little as possible. No IP addresses, fingerprinting or third-party scripts. Recordings
  never leave the device. New stored fields, tables or event kinds need an ADR. **[CI]**
- **RB-0.6 Every change goes through a PR into `main`**, with `ci_result` green, every review conversation resolved,
  and squash merge. Never weaken, skip or delete a test to get green. **[CI]** (ruleset)
- **RB-0.7 No lawyer referrals.** Do the legal analysis with AI expert agents and encode red lines as CI checks.
- **RB-0.8 Public repo.** Never commit secrets, the private business plan or economics model, review transcripts,
  the 2011 survey, or anything from `materials/`.
- **RB-0.9 Stay on the roadmap.** Every PR advances one roadmap item in `docs/ROADMAP.md` or is a small `M`
  (maintenance) fix. **[CI]**
- **RB-0.10 Evidence over claims.** Nothing is "done" without test output, a CI link or a screenshot that proves it.
  **[CI]**

---

## §1 Agent protocol (every session, every tool)

- **RB-1.1 Read order.** 1) `AGENTS.md` 2) the banner at the top of `HANDOFF.md` 3) the current phase in
  `docs/ROADMAP.md` and the item you will work on 4) §0 of this file plus the sections for your change type
  5) the last 10 lines of `docs/PROGRESS_LOG.md` and the latest file in `docs/reviews/` 6) open PRs, so you don't
  collide. If an open PR touches the same files, pick other work.
- **RB-1.2 Declare scope before editing:** tool and model, roadmap id (`P<phase>.<n>` or `M`), the rule ids you touch,
  the paths you expect to change, and the item's acceptance criterion copied from the roadmap. This becomes the top of
  the PR body (`.github/pull_request_template.md`).
- **RB-1.3 One roadmap item per PR.** Out-of-scope things you notice go in the PR's "Out of scope noticed" section or
  the roadmap backlog. Do not fix them in the same PR.
- **RB-1.4 Branch names** start with your tool's prefix from `docs/governance/trust.json`: `claude/`, `codex/`,
  `cursor/`, `grok/`, `copilot/`, `antigravity/`, `jay/`. `feat/` and `fix/` are accepted only when the PR body's
  `Agent:` line names the tool, and the PR gets the lower of that tool's tier and T2. `agent/` is retired. **[CI]**
- **RB-1.5 Size limits** per PR (changed lines, excluding `package-lock.json` and screenshot baselines): T3 1,500 lines,
  T2 800, T1 300. Content PRs: at most 25 items added or changed. Larger work becomes stacked PRs. **[CI]**
- **RB-1.6 Protected paths** (list in `docs/governance/trust.json`, enforced by CI) change only with an accepted ADR in
  `docs/decisions/` whose `paths:` cover them. Content items change with a review record instead (§5.6). **[CI]**
- **RB-1.7 Thresholds.** Any change to a value in `tests/standards.json`, looser or tighter, needs an ADR naming the
  key and quoting the measured baseline. Never set a threshold the shipped content cannot meet. **[CI]**
- **RB-1.8 Closeout.** Add one line to `docs/PROGRESS_LOG.md` in the PR:
  `- YYYY-MM-DD <Tool> [<roadmap id>]: <what changed>. Next: <next roadmap id or action>.` **[CI]**
  Update the HANDOFF banner only when the phase or the top three priorities change. If the log conflicts with another
  PR, merge `main` and keep both lines.
- **RB-1.9 Done claims.** "All done", "fully complete", "production-ready", "everything works" and similar are banned
  in PR bodies and log lines. Tick a roadmap box only in a PR whose body has an `Acceptance evidence:` line. **[CI]**
- **RB-1.10 Maintenance budget.** At most 40% of the last 20 tagged progress-log lines may be `[M]`. Past that, a new
  `M` PR fails unless its body says `Severity: user-facing bug`. This keeps tools on the roadmap instead of polishing.
  **[CI]**
- **RB-1.11 Trust tiers.** T3 trusted (protected paths with an ADR), T2 standard (anything not protected), T1
  probation (allowlisted paths only, no auto-merge, may add tests but not remove or change test lines), T0 suspended.
  Tiers live in `docs/governance/trust.json` and are read from `main`, so a PR can't promote itself. **[CI]**
- **RB-1.12 Promotion and demotion.** Promotion: after 5 consecutive merged PRs with no revert, no overridden check and
  no false done claim, a T3 tool may propose a promotion ADR. Jay can veto. Demotion by one tier is immediate when a
  tool's PR is reverted for a rule breach, touches a protected path without an ADR, makes a done claim a later PR
  disproves, or weakens a test. Two demotions in 30 days means T0.
- **RB-1.13 Don't rewrite what you didn't touch.** No drive-by reformatting, renames or file moves outside the item.
  No new top-level files or folders without an ADR.
- **RB-1.14 Merging Jay's or another tool's work.** Merge `main` into your branch rather than rebasing someone else's
  commits. Never force-push a branch you did not create.
- **RB-1.15 These guardrails stop mistakes, not sabotage.** Every commit is authored as Jay, so identity comes from the
  branch prefix and the `Agent:` line. Pretending to be another tool, or editing governance to pass your own PR, is a
  T0 offence and a full revert.

## §2 Voice and copy

- **RB-2.1 Voice.** A senior GP colleague: direct, second person, active, present tense. Each sentence carries a fact,
  an instruction or a number.
- **RB-2.2 Banned slop** in pages and UI strings: unlock, supercharge, seamless, empower, revolutionise, cutting-edge,
  game-changer, elevate, delve, journey, leverage, harness, "in today's", "whether you're", "look no further",
  "dive in", "next level", AI-powered, world-class, best-in-class. **[CI]** (`content/style/copy-lint.json`)
- **RB-2.3 No emoji** anywhere: pages, UI, content, commits, PR titles. **[CI]** for `src/`, `content/` and `dist/`.
- **RB-2.4 No exclamation marks** in UI copy. No "Oops", "Great job", pep talk or loss-framed nags ("Don't lose your
  streak"). **[CI]** for headings and buttons.
- **RB-2.5 Length.** UI sentences 20 words or fewer. Headings 6 words or fewer, sentence case, no "X: the Y you Z"
  formula. Buttons are verb plus object ("Start 5 questions"), never "Click here" or a bare "Learn more".
- **RB-2.6 Australian English** (paediatric, haemoglobin, anaemia, organise, centre, program). Dates "15 January 2027"
  or "Fri 15 Jan", times "5 pm", a space before units ("500 mg", "37.9 °C"), numerals for doses, counts and durations.
- **RB-2.7 Honest numbers.** Every percentage built from users shows n beside it. No percentile below n = 30. Never
  "national percentile", "full mock", volume claims ("10,000 questions"), or "pass probability" / "chance of passing"
  before the calibration success test passes (`docs/ROADMAP.md` §3). **[CI]** (guards.json)
- **RB-2.8 Specific beats generic.** Results end with a concrete next step and its time cost ("Tomorrow: 12 reviews,
  8 new in Renal, about 25 min"), never a generic button. Errors say what happened and what to do, and that progress is
  safe.
- **RB-2.9 One legal line, once.** "Education only, not medical advice" sits in the footer. No other disclaimers on
  item screens.
- **RB-2.11 Minimal text, no marketing chrome (Jay, 19 Dec).** No hero banners, taglines, feature-grid sections,
  testimonial-style blocks or long introductions. Each screen leads with the thing the user came to do; explanatory
  prose is cut to the minimum, on desktop and mobile alike.
- **RB-2.10 Superseded ideas that must not return:** "Reviewed by Dr X", amber "Review pending" strips, review badges,
  karma, recall debriefs, "unlock with 5 friends", named leaderboards, XP, streak freezes, confetti.

## §3 Design system

- **RB-3.1 Tokens only.** Colours only in `src/css/tokens.css`, in light and dark pairs **[CI]**. Spacing `--s1`..`--s8`
  (4 to 64 px), type `--fs-*`, radius `--r-*`, z-index `--z-*`. No id selectors **[CI]**.
- **RB-3.2 Typography.** System font stack, no webfonts without an ADR. Weights 400, 500, 600, 700. Body line height
  1.55, headings 1.15. One `h1` per page **[CI]**; heading levels never skip. Timers and stats use tabular numerals.
- **RB-3.3 Colour meaning.** `good`, `bad` and `warn` are feedback only, never decoration. `accent` is for actions and
  links. Right and wrong always carry a word or icon as well as colour. No gradients, glows or glassmorphism beyond the
  existing header blur.
- **RB-3.4 Layout.** `.wrap` (page), `.narrow` (46rem), prose measure. No horizontal overflow at 320, 375, 768 or
  1280 px **[CI]**. Tap targets 44 px below 1024 px **[CI]**.
- **RB-3.5 Motion.** Only transform, opacity, box-shadow and border-color animate. Nothing loops or animates on scroll.
  `prefers-reduced-motion` turns transitions off.
- **RB-3.6 Dark mode** follows `prefers-color-scheme`. Every component works in both themes; axe runs in both **[CI]**.
- **RB-3.7 Icons and images.** Inline SVG, `currentColor`, `aria-hidden` with a text label. No icon fonts, CDNs, stock
  photos, AI-generated people, mascots or decorative illustrations. Clinical images only under CC BY or CC0, credited in
  the About panel.
- **RB-3.8 Components.** Use the existing ones first (btn, card, pill, note, steps, field, check, timer, app-bar, stat,
  price, menu, item and About panel). A new component gets a commented block in `app.css`, every state styled
  (hover, focus-visible, disabled, error, empty, loading, long text at 320 px), and a visual baseline.
- **RB-3.9 "Unfinished" is a bug.** Placeholder or debug text (lorem, TODO, undefined, null, NaN, `[object`), unstyled
  native controls, invented class names, off-scale spacing, missing focus rings, a data region with no empty or error
  state, layout shift. **[CI]** grows to catch each one (roadmap P0.10).
- **RB-3.11 Not boilerplate (Jay, 19 Dec).** The site must not look like a stock LLM or template design. Design,
  interaction and mechanics should feel original to Examlet. The current logo, intro and marketing style are rejected
  and due for replacement.
- **RB-3.10 Visual changes are declared.** A UI PR says `Visual change: intended` or `none`, and an intended change
  includes before and after screenshots at 375 and 1280 px.

## §4 Code

- **RB-4.1 Stack.** Vanilla ES modules, static pages built by `scripts/build.mjs`, a tiny Worker only for `/api/*`.
  No frameworks, bundlers, transpilers or CDNs. New npm dependencies (runtime or dev) need an ADR.
- **RB-4.2 DOM safety.** No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` or
  `new Function` **[CI]**. Build DOM with the `core.js` helpers. Links come only from https URLs in content.
- **RB-4.3 Accessibility.** WCAG 2.2 AA via axe at both widths and themes **[CI]**. Every flow completes by keyboard.
  Focus moves to the new heading or stem on step change. Timers and results announce through `aria-live="polite"`.
- **RB-4.4 Performance.** Gzip budgets in `tests/standards.json` **[CI]**. Pages never run the Worker.
- **RB-4.5 Storage.** localStorage keys only under `examlet:v1:`. Storage failures degrade to an in-memory session with
  a visible note. Never silently lose progress.
- **RB-4.6 Errors.** No empty `catch {}` that hides a failure from the user. Every fetch has a visible fallback. No
  `console.log` in `src/js`.
- **RB-4.7 Tests per change type.** UI or JS: an e2e test for the change. Content: content check, provenance, sources.
  Worker or API: a `worker.test` case per branch plus the cost guard. Bug fix: a regression test that fails before the
  fix. Governance or thresholds: an ADR plus a test that proves the rule fails on a bad example.

## §5 Content (AKT, KFP, StAMPS)

- **RB-5.1 Original and Australian.** Written new from public Australian sources. Australian approved drug names
  (paracetamol, adrenaline, salbutamol, furosemide, lidocaine, amoxicillin, cefalexin, levothyroxine), no brand names,
  SI units, Australian settings (Medicare, PBS, rural and remote practice).
- **RB-5.2 Culturally safe language.** "Aboriginal and Torres Strait Islander" people, never "ATSI", "Aborigines" or
  "Indigenous status". An Aboriginal or Torres Strait Islander context is never the cue to the answer.
- **RB-5.3 SBA standard.** Stem a vignette of 40 to 140 words (age, sex, setting, complaint, history, examination,
  results). The lead-in is a question that can be answered with the options covered, 20 words or fewer, never negative
  (EXCEPT, NOT, LEAST, incorrect). 5 to 8 homogeneous options, 25 words or fewer each, no "all/none of the above".
  Explanation 60 to 200 words that leads with the discriminating fact and names the guideline position plainly.
  `option_notes` for every option: why it is right or wrong.
- **RB-5.4 Cueing.** Key not more than 10% longer than every distractor **[CI]**. At most one distractor per item
  contains an absolute term (always, never, only, all, must). No letter more than 35% of keys **[CI]**. KFP keys are not
  all consecutive letters, and keyed options are not visibly longer than distractors.
- **RB-5.5 Sources.** Every item has at least one free primary Australian source (RCH, Australian Immunisation Handbook,
  RACGP Red Book, Australian Asthma Handbook, COPD-X, Heart Foundation, Kidney Health Australia, Stroke Foundation,
  ASHM, ASCIA, NHMRC, TGA, PBS, ACSQHC, state health guidelines, Australian Prescriber and similar) that supports the
  key. Each source has title, publisher, version, `accessed` date and an https deep link (not a homepage). Paywalled
  sources (eTG, AMH, UpToDate) may be cited as extras, never quoted, never the only source. Banned: recall or exam-tip
  sites, forums, Wikipedia, AI-generated pages, promotional pages. No more than 12 consecutive words copied from any
  source. Sources show as clickable links in the collapsed About panel.
- **RB-5.6 Provenance.** `content/provenance/ledger.json` holds a hash of every shipped item and the review record that
  passed it **[CI]**. A PR that adds or changes items must add a review record in `docs/reviews/content/RV-*.md` listing
  every changed id, the panel roles, each verdict and the sources checked **[CI]**. A PR that removes ids, changes more
  than 25 items, or replaces more than 20% of a bank needs an ADR **[CI]**. Bank sizes never fall below the floors in
  `docs/governance/trust.json` **[CI]**.
- **RB-5.7 Review pipeline.** Author agent (examiner role) writes drafts. At least three independent reviewer agents in
  separate sessions (two hostile clinicians who each re-verify the key against a free primary source, plus a
  psychometrician and a legal and integrity reviewer; for StAMPS add examiner, educator and cultural safety) return
  pass, fix or kill. A chair who did not author the batch rules on conflicts. The author fixes or rebuts with a source.
  A fresh clinician and psychometrician audit every changed item. Only then is the status `reviewed`. Clinical
  correctness beats psychometrics; legal beats both. Use a different model for one reviewer where practical. Full
  transcripts stay private in the project files; the record in the repo is a summary.
- **RB-5.8 Blueprint.** Coverage follows the colleges' published curriculum units and domains. New batches fill the
  largest gaps first, and the PR says which gaps it fills. Every unit reaches at least 3 AKT items in P0 and at least 8
  by P3.
- **RB-5.9 Errata.** S1 (wrong key, unsafe, legal): hide the item the same day, fix within 7 days. S2 (outdated,
  ambiguous, dead link): fix within 14 days. S3 (typo): next batch. Every change to a live item's answer, options or
  clinical facts gets a public entry in `content/errata.json`.
- **RB-5.10 Review dates.** `review_by` at most 12 months after review (6 months for immunisation, STI, drug safety and
  anticoagulation). An item past its date is refreshed or hidden.
- **RB-5.11 Exam freeze.** No content merges from 7 days before a sitting until the day after, except S1 fixes.
- **RB-5.12 No real people or places in AKT and KFP stems.** No names, phone numbers, addresses or real practices.
  StAMPS uses only the fictional Calder Springs canon.

## §6 Product and engagement

- **RB-6.1 Retrieval first.** Every mode is a test, never re-reading. Feedback shows the answer, why it is right, why
  each distractor is wrong, and the source link.
- **RB-6.2 Ethical return loop.** Spaced review tuned to the user's exam date, interleaved daily sets, consistency shown
  as "studied 5 of the last 7 days". No resetting streak counters, streak freezes, loss-framed nags, XP, gems, levels,
  leaderboards or "unlock by recruiting".
- **RB-6.3 Free core.** When Examlet charges, retention basics stay free: a daily interleaved set, explanations,
  sources and errata. Founding members never pay, including resits.
- **RB-6.4 Never build:** a runtime AI tutor or chatbot, forums or comments, user-submitted questions, post-exam
  per-domain debriefs, free-text fields after an exam, native apps before revenue. An installable web app (PWA) or a thin Play Store
  wrapper of examlet.com (Trusted Web Activity) is not a native app; any store fee still needs Jay's yes (RB-7.4).
- **RB-6.5 Measurement** uses only bounded anonymous counters (one increment per device per event, keys from fixed
  enums) and Cloudflare's free zone analytics. No per-user rows beyond founding sign-ups and error reports.

## §7 Cost and infrastructure

- **RB-7.1** The cost guard blocks crons, KV, R2, Queues, Durable Objects, AI bindings, logs, extra databases, uncapped
  tables, scans and Worker-rendered pages **[CI]**. Raising a cap in `src/worker/budget.js` needs AU$1,000 cumulative
  revenue first.
- **RB-7.2** GitHub Actions stays on the free public-repo tier. No `schedule:` triggers. Link checks run only on PRs
  (changed URLs) or by hand.
- **RB-7.3** Token spend: content and review runs are sized to the job. Use agents where they clearly pay off; never run
  open-ended loops.
- **RB-7.4** Never pay for a tool, plan or review capacity without Jay's yes.

## §8 Legal and integrity

- **RB-8.1** The copy rules in `content/legal/guards.json` apply to every page, UI string and content field **[CI]**.
- **RB-8.2** Name a college only as a guideline publisher or exam owner. No claims about how exams are marked beyond the
  published handbooks. No affiliation or endorsement claims **[CI]**.
- **RB-8.3** No pass guarantees, outcome guarantees, pass-rate claims or "no refunds" wording **[CI]**.
- **RB-8.4** Legal pages describe the review panel truthfully: AI reviewers in clinician, examiner and educator roles.

## §9 Changing this rulebook

- **RB-9.1** Propose a change as a PR that edits this file, raises the `Version:` line and adds an ADR
  (`docs/decisions/ADR-NNNN-*.md`, template ADR-0000). **[CI]**
- **RB-9.2** The ADR needs at least two `approve` verdicts and no `reject` from reviewers other than the proposer,
  drawn from the review committee roles in `docs/REVIEW_COMMITTEE.md`. Verdicts from a different AI vendor count double
  in spirit: get one wherever possible.
- **RB-9.3** ADRs that touch cost, legal, content banks, trust tiers or pricing set `jay_required: true` and need a
  `Jay-approved:` line in the PR body quoting Jay's own words. Jay can veto any ADR at any time; a veto is carried out
  by a revert PR that cites the ADR.
- **RB-9.4** Versioning: MAJOR for a change to §0, the trust tiers or protected paths; MINOR for a new rule or check;
  PATCH for wording. Rule ids are never reused; removed rules are struck through.

## Changelog

| Version | Date | ADR | Change |
| --- | --- | --- | --- |
| 0.1.0 | 2026-12-19 | none yet | Draft from the planning panel of 19 Dec 2026. |
| 0.2.0 | 2026-12-19 | ADR-0002 | RB-0.2 points at the university-only exception (a §0 change; minor bump while the rulebook is a pre-1.0 draft). |

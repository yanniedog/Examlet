# Copy audit: examlet.com and Android app (UX copy editor)

Applies to web and Android alike, with the same strings. Counts are visible words in `<main>` of `dist/*.html` (built 19 Dec), excluding the 67-word footer. JS screens were counted from their strings.

## Findings that change the plan
- **The banned-word lint doesn't run.** RB-2.2 points to `content/style/copy-lint.json`, but that file doesn't exist. "unlock" appears 5 times (`auth.js`, `practice.js`, `kfp.js`).
- **Legal copy can leave the screens without failing CI.** The test (`tests/unit/site.test.mjs`) checks the `/practice` and `/kfp` sets against the page text plus every JS string. A single `about.js` sheet that holds the practice set therefore passes. The footer set has to stay in the HTML of every page. The `/checkin` debrief set and the `/pricing` alpha set have to stay on their own pages, because they are notices at the point of collection or sale. Compress those sets, but keep them on the page.
- **"Education only, not medical advice" appears 4 times** (akt, kfp, practice, footer). RB-2.9 says once. Keep it in the footer only.
- **Every page has an eyebrow** (10 pages). Remove the class.
- **University bank: blocked until the AI legal committee rules and a scoped guards exception is accepted** (ROADMAP gate). Copy for it is not designed here. Until then no university item, label or "past questions" wording ships.

## LLM-copy tells in the current copy
1. **Aphorism as h1:** "Rehearse the exam before you sit it."
2. **Eyebrows above every h1**, often repeating the h1: "Pricing" above "Free during alpha", "Account", "Accountability", "Later in 2027".
3. **Card grids of kicker + h3 + paragraph:** "What you get", the three AKT/StAMPS cards, the AKT mode cards.
4. **Triads:** "Original, sourced, dated"; "No ads, no trackers, no third-party scripts"; "speaking, timing and getting scored"; "timer, flagging, a question navigator and lab values".
5. **"Not X, but Y" framing:** "A viva studio, not a question bank".
6. **Trust headings:** "Built to be trusted", "Readiness you can check", "Private by design", "Practice that feels like the day".
7. **Sentences that justify themselves:** "You get better at it by speaking, timing and getting scored, so that is what this studio does." "A readiness score is only useful if it matches reality." "Clinical content must be right." "Examlet is building exactly that".
8. **The same feature list repeated in 5 places:** "full AKT practice, timed simulations, your daily plan and the Shadow Sitting. Free during alpha."
9. **Scarcity CTA:** "Be one of the first 100".
10. **Describing the UI the user is looking at:** the Shadow "How it works" list, "Choose an option to see the answer…", "Each case gives the history, examination and results…".

## Page-by-page

| Screen | Now | Budget | Delete | Keep |
|---|---|---|---|---|
| Home `/` | 301 | 60 | eyebrow, hero h1 and subhead, "What you get", "Built to be trusted", founding section prose | the 5 questions (moved to the top), exam rows, one founding line |
| AKT hub | 260 | 50 + table | format paragraph, all card descriptions, error-log line, medical line | modes as one-line rows, countdown, coverage table (collapsed) |
| Practice question (JS) | ~25 chrome | 15 chrome | option hint, keyboard hint (keep it as a tooltip on desktop only), inline originality line | Flag, Labs, nav, About sheet |
| Results (JS) | ~45 | 40 + data | readiness paragraph (moves to the "?" sheet) | score, readiness, weakest-first bars, next step, review |
| KFP | 104 | 25 | intro paragraph, "About these cases" | one rule line |
| StAMPS studio | 150 | 40 | intro, all 3 descriptions, originality block (moves to the sheet) | 3 modes, one line of format |
| Shadow Sitting | 127 | 45 | "How it works" | one dates line, privacy line |
| Founding | 104 | 45 + labels | eyebrow, long intro | qualified "free for life" |
| Login | 37 + ~60 JS | 25 | feature list, "unlock" | Google button, age, terms |
| Check-in | 221 | 120 | intro, per-form explainers | the whole debrief legal set (compressed) |
| Pricing | 236 | 150 | eyebrow, "For transparency", the competitor table (marketing, and a comparative-pricing risk) | the whole `pricing_alpha` set |
| Calibration / Error log / For AI builders | 107 / 53 / 76 | 60 / 25 / 40 | the self-justifying opening sentence on each | the data, the definitions, the contact address |
| Footer | 67 | 40 | the originality and collection sentences (move to the About sheet), "For AI builders" link | the full footer set |
| Terms / Privacy / Integrity | 1684 / 1855 / 769 | no budget | none | these legal pages are where the moved legal copy goes |

## Replacement strings

**Home** (≤60 words, not counting question content)
- h1: `Your exams`
- Search placeholder: `Exam, unit or university`
- Rows, formatted `name · date · count`, with one button each:
  - `RACGP AKT · Fri 15 Jan · 27 days` [`Try 5 questions`]
  - `ACRRM StAMPS · viva` [`Open studio`]
  - `AKT Shadow Sitting · 3–10 Jan` [`Remind me`]
- The question card starts straight away: `1 of 5 · no sign-in`
- Founding line: `First 100 members stay free for life while Examlet runs.` [`Join free`]

**AKT hub** (≤50)
- h1: `AKT`
- Status line: `Fri 15 Jan 2027 · 27 days · 412 answered`
- Rows:
  - `Readiness check · 15 q · 24 min` [`Start`]
  - `Revision · untimed` [`Start`]
  - `Timed simulation · 50 q · 80 min` [`Start`]
  - `KFP · 36 cases` [`Open`]
  - `Shadow Sitting · 3–10 Jan` [`Open`]
- Coverage, collapsed: `Coverage · 138 questions`
- Done for today: `All caught up. Tomorrow: 12 reviews, about 15 min.` [`Start a simulation`]

**Practice question** (≤15 words around the item)
- Top bar: `Timed simulation · 12/50 · 61:20` [`Flag`] [`Labs`]
- After answering: `Correct` / `Answer: C` + `Renal · CKD`
- Under the explanation: [`Sources`] [`Report an error`]
- Sources sheet = the existing collapsed "About this question" panel (same rules: review note and date live only there). Text for AKT/KFP items; other banks need their own provenance text:
  `Original question, written from the cited guidelines; none taken from any exam. Checked by Examlet's panel of AI clinician reviewers. Last reviewed 12 Dec 2026. Fixes go on the error log.`
- Submit dialog: `Submit? 3 unanswered, 2 flagged. Answers then lock.` [`Submit`] [`Keep going`]

**Results** (≤40)
- `38/50 · 76% · 74:10`
- `Readiness band 60-69` [`?`]. Show first attempts, units covered out of available units, total answers on this device and up to three linked practice gaps. Use the available practice bank, excluding reserved questions until release. Below 15 answers show `Answer 15+`. The sheet explains how coverage affects the band. Only after calibration succeeds may it link to `/calibration` with `Checked against real results.`
- Bars heading: `Weakest first`
- Next step (RB-2.8): `Tomorrow: 12 reviews, 8 new in Renal · about 25 min` [`Start Renal`]
- `Review 50` (collapsed)

**KFP** (≤25)
- h1: `KFP`
- `36 cases. Choose the stated number; extra choices score zero.` [`Start 5 cases`]
- In a case: `Case 2/5 · choose up to 3 · 1 chosen`

**StAMPS studio** (≤40)
- h1: `StAMPS`
- `8 scenarios · 10 min each · answered aloud`
- Rows:
  - `Solo · read 5 min, speak 10, self-score` [`Start`]
  - `Partner · you hold the examiner script` [`Start`]
  - `Full circuit · all 8` [`Run circuit`]
- Next to Record: `Stays on this device.`
- Scoring: `Score each area 0–7. 4 is at standard.`
- About sheet: `24 original scenarios set in a fictional rural town. Not ACRRM material. Don't rehearse or share real assessment scenarios.`

**Shadow Sitting** (≤45)
- h1: `AKT Shadow Sitting`
- `3–10 Jan 2027 · 50 questions · 80 min in one go`
- Button by state: `Opens Sun 3 Jan, 1 pm` / [`Start sitting`] / `Closed. Results 11 Jan.`
- `Only your score is sent, with no name or email. Comparison appears after 30 people finish.`
- Result: `Higher than 64% of 212 sitters.` (n is always shown)

**Founding sign-up** (≤45, not counting labels)
- h1: `Join free`
- `Free during alpha. The first 100 members stay free for life while Examlet runs.`
- Labels: `Email` · `Exam` · `I'm 18+ and accept the Terms` · `Email me on results day` · `Occasional product news`
- Button: `Join free`
- Under the form: `We keep your email, exam and these choices.` [`Privacy`]
- Success: `You're on the list. If you're in the first 100, we'll confirm by email.`

**Login** (≤25)
- h1: `Sign in`
- [`Sign in with Google`]
- Checkbox: `I'm 18 or older.`
- `Signing in accepts the Terms. We keep your Google name and email only.`
- Practice gate: `Sign in to keep going. Free during alpha.` [`Sign in with Google`] [`5 free questions`]
- Errors (each says what to do):
  - `Sign-in cancelled.`
  - `Sign-in expired. Try again.`
  - `Too many attempts. Wait a minute.`
  - `Google sign-in is down. Your progress is safe on this device.`

**Footer** (≤40; must satisfy every `footer` regex in every page's HTML)
```
EyeX Pty Ltd · ACN 669 458 306 · ABN pending registration
Not affiliated with RACGP, ACRRM or any college. Education only, not medical advice.
Terms of Use · Privacy Policy · Exam integrity · Error log · About · Report a concern or takedown · hello@examlet.com
```
`site.json` needs `entity_name: "EyeX Pty Ltd"` and `acn: "669 458 306"`.

**One "About" sheet** (`about.js`; a bottom sheet on Android, a dialog on desktop, opened from the footer "About" link). This is where the copy moved off screens goes:
- independence statement
- originality and the AI review panel (RB-8.4 wording)
- no ads or trackers; history stays on the device
- how readiness is built, with a link to calibration
- For AI builders
- operated from Tasmania

There are no review badges or "pending" strips anywhere.

## Copy rules for CI (max 12)
Already in the rulebook, so not repeated here: banned slop (RB-2.2; create the missing `copy-lint.json` and add `unlock` enforcement), emoji (2.3), exclamation marks and pep talk (2.4), sentences ≤20 words and headings ≤6 (2.5; not yet enforced, so add a check), one legal line (2.9), and guards.json. The new rules below assume item content, tables and legal pages carry `data-copy-exempt`.

| # | Rule | Check |
|---|---|---|
| C1 | Word budget per screen | visible non-exempt words in `<main>` ≤ `standards.json` `copy_budget[path]` (default 60; JS screens are measured in Playwright on Android-width viewports) |
| C2 | No eyebrows or kickers | `class="[^"]*\b(eyebrow\|kicker\|tagline\|hero)\b` in `src/` |
| C3 | No prose blocks | any non-exempt `<p>` over 25 words; more than 2 consecutive `<p>` |
| C4 | Cards don't describe | inside `.card`/`.row` on hubs, no `<p>` over 8 words |
| C5 | No trust or marketing headings | `(?i)\b(built (to\|for)\|by design\|you can (trust\|check)\|feels? like\|made for\|everything you need\|all[- ]in[- ]one\|designed (to\|for))\b` |
| C6 | No contrast framing | `(?i)\bnot (just )?an? [a-z ]{1,25}, (but )?(an?\|the) \|\bisn't just\b\|\bmore than (just )?an?\b` |
| C7 | No triad headings | heading text matching `^\w+, \w+,? (and )?\w+\.?$` |
| C8 | h1 is a label, not a slogan | `<h1[^>]*>[^<]*[.:?]\s*</h1>`, or an h1 over 4 words on hubs |
| C9 | No filler | `(?i)\b(for transparency\|be honest\|simply\|exactly that\|so that is what\|whenever you are ready\|thank you:\|truly\|really)\b` |
| C10 | Medical line only in the footer | `not medical advice` must match 0 times inside `<main>` |
| C11 | No repeated UI sentences | any UI sentence of 8+ words that appears in more than one string; use a shared constant |
| C12 | No scarcity or urgency | `(?i)\b(be one of the first\|don't miss\|limited (time\|places)\|only \d+ (left\|spots\|places)\|hurry)\b` |

The guards.json rules (including "readiness score", never "pass probability") stay as they are. C1–C12 sit alongside them.

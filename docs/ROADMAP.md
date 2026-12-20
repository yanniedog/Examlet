# Examlet master roadmap

Version: 0.1.0 (DRAFT, 19 Dec 2026, from the planning panel; still to be contested by the review committee and
adopted by ADR). Once adopted, phases and gates change only by ADR after a gate review (§5).
Items inside a phase can be added, split or reordered by any T2+ tool in a normal PR.

## 1. Where we are going

**Mission.** Australian GP registrars rehearse for their college exams with original, guideline-cited material that
is right, current and worth coming back to, and Examlet earns enough to keep it that way.

**Strategy in one paragraph.** Win the RACGP AKT and ACRRM StAMPS niche on trust (every item cited, errors fixed in
public) and on return pull (spaced review tuned to the exam date, honest readiness feedback, a free national Shadow
Sitting). Grow the bank before anything else, because a thin bank is the fastest way to lose a registrar. Take the
first money as refundable pre-sales in the 2027.2 cycle, then climb the registrar's exam ladder (AKT and KFP, then
ACRRM MCQ, then RACGP CCE) so users stay after they pass. Keep running costs at zero until revenue pays for each step.
The calibration report (readiness score against real results) is a long-term moat, realistic only once 2027 and
2028.1 sittings are pooled; sell on currency, citations and rehearsal until then.

**North-star metric: Weekly Rehearsers (WR).** People per ISO week who finish a real rehearsal unit (20+ AKT items, a
KFP set, or one self-scored StAMPS scenario). Counted once per device per week as a bounded anonymous counter.
Judge it at peak windows (the 6 weeks before a sitting), sitting against sitting.

**Guardrail metrics** (all from bounded counters, `RB-6.5`):

| Metric | Target |
| --- | --- |
| Week-2 return of new users, in peak windows | 35% or more |
| Confirmed errors per 1,000 answers | under 0.5; no safety-critical error open over 48 h |
| Sean Ellis "very disappointed" (n 30 or more) | 30% by end of P1, 40% by end of P3 |
| Cloudflare usage | under 10% of included quota; cash within the phase ceiling |
| Integrity incidents (guard failures merged, college notices) | 0 |

## 2. Current phase

The current phase and top three priorities live only in the banner at the top of `HANDOFF.md`, so there is one copy.

## 3. Phases

Each phase has a goal, what is in, what is out, the gate, and the decisions open at the gate. Spend ceilings are
cumulative cash out of pocket, excluding Jay's existing Workers Paid plan. Before first revenue the ceiling is A$0:
any cost needs Jay's yes (RB-7.4). Dates for 2027.2 onward marked (est.) must
be confirmed from the college pages before the phase starts.

### P0 Launch window: 19 Dec 2026 to 17 Jan 2027

Anchors: AKT 2027.1 Fri 15 Jan, KFP Sat 16 Jan. Shadow Sitting Sun 3 Jan 1 pm AEDT to Sun 10 Jan, results Mon 11 Jan.
Pre-exam self-rating 12 to 14 Jan. Content freeze from Fri 8 Jan (`RB-5.11`).

**Goal.** Named real candidates finish a timed sitting, come back, and find no critical errors.

**In.**

- [ ] **P0.1 Governance.** Review committee contests these drafts; adopt v1 by ADR-0001; build trust tiers, PR
      template, governance CI, provenance ledger, pointer files for every AI tool. Acceptance: `check-pr.mjs` runs inside `ci_result`; ledger
      test fails on an unrecorded item edit.
- [ ] **P0.2 Clickable sources and real review dates.** About panels on AKT, KFP and StAMPS render every source as an
      https link (new tab, `rel="noopener"`). The date shown stays `written`, which Jay confirmed records the
      panel's pre-release review (a separate review date appears only after a re-review). Fix the StAMPS sources with
      no URL or `accessed` date and the "frusemide" uses (review record). Acceptance: e2e test clicks a source link on
      each surface; content check fails a source without an https deep link.
- [ ] **P0.3 "Why not the others".** Render every AKT `option_notes` entry in instant feedback and in results review.
      Acceptance: e2e test sees five notes on a five-option item.
- [ ] **P0.4 Bank growth and a sealed Shadow pool.** Author 60 or more new AKT items through the full panel pipeline
      (`RB-5.7`), filling the thinnest units first (haematology, professional practice, Aboriginal and Torres Strait
      Islander health, infectious disease). 50 of them are held out of practice as the Shadow pool until 11 Jan.
      Acceptance: every unit has 3 or more items; Shadow draws only from the sealed pool; review records in the PRs.
- [ ] **P0.5 Exam-date spacing.** Review intervals capped at 20% of days to the exam; rest days 25 Dec and 1 Jan; final
      48 hours shows only confident misses and a logistics checklist; every results screen ends with tomorrow's plan
      and its time. Acceptance: unit tests for the scheduler at 27, 7 and 1 days out.
- [ ] **P0.6 Confidence tap.** Sure, unsure or guess before the reveal. Confident misses come back the next day; correct
      guesses count as misses for scheduling. Acceptance: e2e flow.
- [ ] **P0.7 Readiness card that means something.** Band (not a bare integer), what it rests on ("142 first attempts,
      18 of 21 units") and the three gaps that would move it most. Model `r1` stays frozen; a parallel local `r2`
      (first attempts only, blueprint weighted) is snapshotted for later comparison. Acceptance: unit tests; r1 output
      unchanged on fixtures.
- [ ] **P0.8 Progress that survives.** `navigator.storage.persist()`, export and import of progress as a file, a
      home-screen prompt on iOS Safari (its 7-day storage purge would wipe a resitter's history). Acceptance: e2e export
      then import restores history.
- [ ] **P0.9 North-star counters.** One `use` event kind with fixed enums (first answer, taste done, activated,
      weekly rehearser, week-n return, export used), once per device per event, bounded keys, plus a batched weekly
      answer counter as the denominator for the error rate. A device that clears storage can count twice; accept
      that and say so wherever the numbers are used. Needs an ADR (Worker is
      protected). Acceptance: cost guard passes; worker tests per branch.
- [ ] **P0.10 Finish and slop checks.** Unfinished-state e2e (`RB-3.9`), unknown-class lint, CSS scale lint, visual
      baselines for the key pages. Acceptance: each check fails on a planted bad example.
- [ ] **P0.11 Content checks, batch 1.** Sources (https deep link, free primary source, accessed date), approved drug
      names, US spellings, SI units, caveat strings in content fields, option notes, KFP consecutive keys.
      Acceptance: each check fails on a planted bad item; the live bank passes or is fixed in the same PR.
- [ ] **P0.12 Launch operations (Jay plus agents).** Google login secrets set, inbox delivery tested, link #1 to 3 to 5
      named candidates, Shadow Sitting run, domain auto-renew on, Cloudflare billing alert and `/api/*` rate limit.

- [ ] **P0.13 USMLE study guide (ADR-0013).** Add one independent, official-blueprint-led guide for Step 1, Step 2 CK and Step 3. Acceptance: the home and mobile menu open the guide, Step links land on their real sections, the official source paths and review evidence are verified, and existing Australian practice stays unchanged.

- [ ] **P0.14 Exam dates and resources (ADR-0014).** Add only `/exam-dates` during P0: source-linked RACGP and
      ACRRM dates and enrolment windows, plus official USMLE appointment guidance and links to publisher resources.
      Preserve published date precision and time zone; mark provisional and enrolment-dependent dates clearly.
      Offer a local all-day .ics download for published dates only, with no enrolment reminders, personal bookings,
      accounts or stored data. Acceptance: the AKT hub link works at mobile width and an overseas browser sees the
      exact provider dates and inclusive multi-day ranges, with no month-only or appointment-only exports.

**Out.** Payments, new exams beyond the scoped P0.13 study guide, redesigns, new pages beyond the above, unreviewed content, anything after the freeze except S1 fixes.

**Gate (Sun 17 Jan).** 20+ accounts; 10+ Shadow finishers; 40%+ of finishers active in 2+ distinct weeks; 0 open
critical errors; spend A$0.

**Proceed needs every gate criterion met.** If a quality, safety or spend criterion fails, the phase extends
until it is fixed, whatever the growth numbers say. The growth options below apply once those pass. This holds at
every gate.

**Decisions.** Proceed if 10+ finishers. Extend if 3 to 9 (2027.2 becomes the real launch, nothing else changes).
Change channel if fewer than 3 finishers but testers rate the content well. **No kill decision on P0 data**: the
window is Christmas and 4 weeks out.

### P1 Results and resitters: 18 Jan to 31 Mar 2027

Anchors: ACRRM MCQ 17 Feb (results 4 Mar), Mock StAMPS 6 to 7 Mar, AKT results early March.

**Goal.** Turn the March fail cohort (about 230 resitters) and the Mock StAMPS cohort into users, and make the bank
deep enough to charge for.

**In.** Post-exam study-process dropdowns and Sean Ellis (16 to 20 Jan, as configured; nothing about the paper). Bank
to 300 AKT, 80 KFP, 36 StAMPS. Outcome reports from 1 Mar (banded, opt-in) and an instant resit plan. Long-horizon
scheduler for resitters. Five plain search pages (AKT format, published pass rates with the RACGP report cited,
guideline changes this year, StAMPS format, KFP format). StAMPS partner-mode share link. Stripe entitlement built behind
a flag (zero D1 rows: signed cookie verified against Stripe on demand). Terms and refund text.

**Out.** ACRRM MCQ marketing, CCE, AMC, B2B, native apps.

**Gate (31 Mar).** 100+ accounts; peak WR 40+; 25+ linked outcomes including 3+ fails; Sean Ellis 30%+ (n 20+);
300 AKT items; errors under 0.5 per 1,000 answers; spend A$0 (pre-revenue).

**Decisions.** Proceed to the pre-sale if 100+ accounts and Sean Ellis 30%+. Extend free one more cycle if 50 to 99
accounts. StAMPS-first pivot if StAMPS sessions per user beat AKT while AKT is flat. Maintenance-mode review if under
30 accounts and peak WR under 10.

### P2 First revenue: 1 Apr to 21 Jun 2027

Anchors: StAMPS 19 to 20 Jun; AKT and KFP 2027.2 about Jul to Aug (est.); ACRRM MCQ 14 Jul.

**Goal.** Take the first money: StAMPS founding sales and a refundable AKT plus KFP 2027.2 pre-sale.

**In.** Stripe live (no fixed fees). StAMPS founding pass A$249 for the first 30 buyers. AKT plus KFP 2027.2 pre-sale
A$199 for the first 50, refundable until 7 days before the sitting. StAMPS Shadow circuit late May. Bank to 450 AKT and
48 StAMPS. ACRRM MCQ tagging plus 100 rural and emergency items for July. FSRS-lite scheduler (MIT-licensed ts-fsrs or
equivalent, vendored, ADR).

**Out.** CCE build, monthly plans, institutional sales.

**Gate (21 Jun).** 25+ paid; A$5k+ gross; refunds under 10%; StAMPS peak WR 20+; spend A$300 or 10% of revenue,
whichever is higher.

**Decisions.** Proceed if 25+ paid. Extend if 10 to 24 (hold price, fix checkout and copy). Lower price (A$149) or
institutional route if under 10 paid with WR met. Kill review if under 10 paid and peak WR under 20.

### P3 Full paid cycle: 22 Jun to 31 Aug 2027

**Goal.** The first full paid AKT cycle and the ACRRM MCQ debut.

**In.** AKT plus KFP pass A$249 after the pre-sale; ACRRM MCQ mode (A$199, or an ACRRM pass with StAMPS at A$549);
Shadow Sitting 3 weeks before; pre-exam self-rating; post-exam process dropdowns; feature freeze from 3 weeks before
the sitting.

**Gate (31 Aug).** Peak WR 120+; 60+ paid this cycle; 15%+ of peak WR converts; cumulative gross A$15k+; week-2 return
35%+; 0 integrity incidents.

**Decisions.** Proceed if all met. Another AKT cycle before CCE if paid is 30 to 59. ACRRM focus if ACRRM converts at
twice AKT. Kill review if under 30 paid across P2 and P3.

### P4 Climb the ladder: 1 Sep to 31 Dec 2027

Anchors: Mock StAMPS 11 to 12 Sep; CCE 2027.2 about Nov (est.); StAMPS 13 to 14 Nov.

**Goal.** Start the AKT to CCE ladder and run a first internal calibration on pooled data.

**In.** Free CCE pilot of 12 cases on the StAMPS studio engine (confirm the current CCE format first); StAMPS at full
A$449; internal calibration v0 from banded counters (published only at k 10+ per cell); AKT 2028.1 sales open;
bank 600 AKT.

**Out.** AMC, RACP, public prediction claims, B2B.

**Gate (31 Dec).** Cumulative gross A$25k+; 30+ CCE pilot users with Sean Ellis 40%+; 100+ linked outcomes; spend 20%
of revenue or less.

### P5 Full price and calibration test: 1 Jan to 30 Jun 2028

**Goal.** AKT at A$349, CCE paid, and the calibration success test on pooled 2027.1 to 2028.1 data.

**In.** Price rise (only if peak conversion holds at 12%+), CCE pass A$449, public calibration report only if it passes
(150+ linked results, 20+ fails, AUC 0.70+, Brier better than the base rate), AMC content pipeline started.

**Gate (30 Jun).** Trailing 12-month gross A$50k+; peak WR 250+; 20%+ of AKT passers move to KFP or CCE.

**Decisions.** AMC next if A$50k+ and the pipeline makes 150+ reviewed items a month. Stay on AU colleges if A$25k to
50k. Kill-or-hobby review if under A$25k. If calibration fails, publish it honestly and drop prediction from the pitch.

### P6 Even out the seasons: 1 Jul to 31 Dec 2028

**Goal.** AMC MCQ (monthly sittings) and one training-organisation pilot if calibration was published.

**Gate (31 Dec 2028).** Trailing gross A$80k to 100k; 3+ product lines above A$10k each; off-peak WR at least 30% of
peak. Decision: scale, hold, or sell or wind down.

### Parallel tracks Jay added on 19 Dec (to be phased by the panel and committee)

- **Android app.** A mobile-first version of everything on examlet.com with no feature gaps and minimal text. Cheapest
  route first (installable PWA, then a Trusted Web Activity wrapper for Google Play). Candidate start: P1, so it is in
  stores before the 2027.2 cycle. Any store fee needs Jay's yes (RB-7.4). Committee design and build order: `docs/android/README.md`.
- **Redesign.** Replace the logo, intro and marketing-style sections with a distinctive, minimal-text design (RB-2.11,
  RB-3.11). Candidate: P1, after the 15 Jan sitting, so nothing breaks during the launch window.
- **University past-question bank.** Pilot accounting, economics and finance: original Examlet versions of publicly
  available past questions, tagged with institution, unit and year. Gate: AI legal committee ruling and a scoped
  exception to the "past papers" copy ban for university content only. Candidate: P2 pilot, scaled in P4 to P6.
- **Exam calendar at scale.** University exam periods and timetables, more colleges (RANZCP, RCPA, RNZCGP, UK
  royal colleges). Candidate: alongside the university pilot.

### Later (2029+, not planned in detail)

RACP Divisional Written Exam, ACEM Primary, MRCGP AKT (UK, through a merchant of record), a "guideline changes" product
for fellowed GPs.

## 4. Money rules

- **Spend unlocks** at cumulative gross revenue: A$1k raise `budget.js` caps; A$3k transactional email (free tier
  first); A$5k professional indemnity cover; A$10k content token budget up to about A$100 a month; A$30k consider a company; A$75k GST registration.
  Total spend stays under 25% of trailing revenue before 2029.
- **Pricing.** One SKU per college cycle (AKT plus KFP together). Raise prices between cycles, never mid-cycle. No A/B
  tests below n 100. 14-day full refund. Resit access rolls a paid pass to the next sitting. No pass guarantee wording.
- **Payments.** Stripe Checkout, no fixed fees, entitlement in a signed cookie with no D1 rows. Prices quoted "incl. GST
  if applicable". Check Stripe's live AU fees before launch.
- **Never:** monthly subscriptions before P5, data sales or licensing, author marketplaces or revenue share, school or
  university products, GAMSAT, B2B before a published calibration report, more than one new exam per phase.

## 5. How the roadmap changes

1. **Gate reviews.** At each gate the review committee (`docs/REVIEW_COMMITTEE.md`) writes `docs/reviews/GATE-P<n>.md`
   with a verdict: pass, pass with conditions, or fail.
2. **Comply or explain.** The planning panel answers every finding in the same file: accepted (with the roadmap or ADR
   change) or rejected (with the reason). Nothing from the next phase starts until that file exists.
3. **Tripwires** trigger an early review: week-2 return under 15% or daily-plan completion under 50% at a gate (then
   freeze features and spend the next phase on bank size and explanation quality); any safety-critical error open over
   48 h; Cloudflare usage over 10% of quota; any college contact; a tool demoted to T0.
4. **Pulse checks** halfway through each phase: one short committee note in `docs/reviews/PULSE-P<n>.md`.
5. **Jay decides** anything that changes the goal, the price, the exams, or a hard rule. Agents put the choice to him
   with a recommendation and keep working on the recommended option where it can be undone.

## 6. Pre-mortem: how this fails, and the built-in prevention

| Failure | Early warning | Prevention |
| --- | --- | --- |
| Launch into a dead window, morale collapse | under 10 Shadow finishers by 10 Jan | No kill on P0 data; the real test is 2027.2 |
| Distribution stalls in closed groups | under 3 of the first 10 named people use it | Named-person links, one-question share links, search pages, Mock StAMPS outreach |
| A wrong dose screenshot circulates | confirmed errors over 0.5 per 1,000 answers | Panel pipeline, clickable sources, public errata, 48 h S1 fixes, review dates in CI |
| "It's ChatGPT questions" stigma | Sean Ellis stuck under 25% despite use | Checkable citations, public errata, extra AI reviewer rounds on a second model |
| College confidentiality action | any college contact | guards.json in CI, no free text after exams, pre-exam-only domain ratings |
| Bank too thin, users run out | users who have seen 80%+ of the bank | Bank quotas are gate metrics: 300 by Mar, 450 by Jun, 600 by Dec 2027 |
| Solo-founder burnout | 2 weeks with no merged PR; more than 3 open PRs | One exam push per phase, out-lists, WIP limit 3, freeze before sittings |
| AI tool drift or sabotage (the Antigravity rerun) | bank hash changes without a record; threshold diffs; reverts | Provenance ledger, protected paths, trust tiers, governance CI, gate reviews |
| Cost blowout | usage over 10% of quota | Cost guard, budget caps, kill switch, billing alert, no schedules |
| Willingness to pay never tested | pre-sale under 10 buyers in 6 weeks | Pre-sale is a P2 gate metric |
| Seasonality misread as failure | off-peak WR drop over 85% | Metrics judged at peak; calendar fills the year (AKT, ACRRM MCQ, StAMPS, CCE) |
| Users leave after passing | share of passers opening KFP or CCE | AKT to KFP to CCE ladder; resit access |
| Competitors add citations or free tiers | competitor pages change; conversion drops at same traffic | Be audit-proof; differentiate on viva and CCE rehearsal and the Shadow Sitting; price under incumbents |
| Payment or consumer-law trouble | refunds over 8%; disputes over 0.5% | 14-day refund, no guarantee wording in CI, GST trigger tracked |
| Platform single points of failure | login completion under 70%; domain renewal | No-login preview stays; domain auto-renew; Examlet-scoped token |
| iOS Safari wipes progress after 7 idle days | export use under 30% of activated users | P0.8 persistence, export, home-screen prompt |

## 7. Backlog (not scheduled; pull into a phase by ADR or gate review)

- Blueprint coverage map by topic; confidence calibration chart; PWA offline cache for today's set; optional signed-in
  progress backup (one capped row per user, only after revenue); study-group median view from 5 members; full 150-item
  timed mock once two non-overlapping sets exist (600+ items).

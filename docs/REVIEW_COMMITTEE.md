# Planning panel and independent review committee

Examlet is planned by one group of AI expert agents and judged by another. Neither is a human, and neither may claim
to be. This file says who sits where, when they meet, and how their findings change the plan.

## The planning panel (owns `docs/ROADMAP.md` and `docs/RULEBOOK.md`)

Seats: strategy and economics; product, engagement and learning science; content standards (examiner, psychometrician,
medical editor); engineering, design system and multi-LLM governance; growth; legal and integrity (Australian
consumer, IP, privacy and health advertising law). Add seats when a phase needs them (for example Android, university
content). The panel drafts phases, items, gates and rules, and answers every committee finding.

## The independent review committee (judges the plan and each phase)

Purpose: impartial appraisal by experts in what users engage with, trust and come back to, and in what fails.

| Seat | Experts it combines | Looks for |
| --- | --- | --- |
| EC, users and trust | A recent candidate of the exam in question (for GP exams, a registrar who has resat); a retention and behavioural designer who refuses dark patterns; a market analyst for that exam's prep market | Does it raise pass odds? Why would they return tomorrow, after a resit, after passing? What makes them trust or abandon it? What do competitors do better? |
| RT, red team | Startup pre-mortem specialist; staff engineer for repos worked by several AI agents; Australian consumer, IP and health-advertising legal analyst | How the plan fails; how an AI tool could drift, overreach or game the rules; contradictions; legal and economic exposure |
| DS, design and mobile | A designer of distinctive, non-template products; a mobile and Android UX lead; a copy editor | Boilerplate, marketing chrome, text bloat, mobile parity, whether the rules are testable |

**Independence rules.**

1. Each seat runs in its own session and has not written the work it reviews.
2. Seats read the plan files and the live code, not the planners' own summary of them.
3. Each seat scores its dimensions 1 to 5, lists findings as `ID, severity, rule or item, problem, required change`,
   and ends with a verdict: pass, pass with conditions, or fail.
4. Where practical, one seat runs on a different model or vendor (for example Codex or GPT for RT while Claude plans).
5. Agents run on Opus 5.5 at medium effort when Claude hosts them (Jay's rule); other tools use their strongest model
   at moderate effort. Keep each report under about 1,500 words: lean beats exhaustive.

## When the committee meets

| Trigger | Output |
| --- | --- |
| Any new version of the roadmap or rulebook (MAJOR or MINOR) | `docs/reviews/REVIEW-<date>-<topic>.md` |
| End of each phase (gate date in the roadmap) | `docs/reviews/GATE-P<n>.md` |
| Halfway through each phase | `docs/reviews/PULSE-P<n>.md` (one short note per seat) |
| A tripwire in `docs/ROADMAP.md` §5 fires | An early `GATE-P<n>.md` |

## Comply or explain

The planning panel answers every finding in the same review file: **A** accepted and changed now, **P** accepted and
scheduled as a roadmap item, **J** needs Jay (put to him as one decision with a recommendation), **R** rejected with
the reason. Nothing from the next phase starts until the gate file exists with every finding answered.

## Template for a gate review

```
# Gate review P<n> (<date>)
Evidence read: <links to merged PRs, CI runs, counter snapshots, errata>
| Metric | Gate | Actual |
Scores per seat (1-5): user benefit, return pull, trust, distinctiveness, content quality, integrity and legal,
cost discipline, plan adherence (drift), economics trajectory.
Findings: ID | severity | item or rule | problem | required change | answer (A/P/J/R + reason)
Verdict per seat and overall: pass / pass with conditions / fail. Decision: proceed / extend / pivot / kill review.
```

## Reviews so far

- 19 Dec 2026: `docs/reviews/REVIEW-2026-12-19-plan.md` (v0 roadmap and rulebook; all three seats pass with
  conditions; findings applied in v1.0.0 by ADR-0001).

---
id: ADR-0001
title: Adopt roadmap v1.0.0, rulebook v1.0.0 and the governance check
status: accepted
date: 2026-12-19
proposer: claude/opus-5.5
roadmap: P0.1a
paths: [.github/**, tests/unit/governance.test.mjs, tests/unit/copy-lint.test.mjs, scripts/governance/**, content/legal/copy-lint.json, content/LICENSE.md, docs/RULEBOOK.md, docs/governance/**, AGENTS.md, CLAUDE.md, GEMINI.md, .agents/**, .agent/**, .cursor/**]
jay_required: false
---

## Context
Jay asked (19 Dec 2026) for a contested, phased roadmap, an independent review committee and a rulebook that binds
every AI tool, after Google Antigravity's PRs 9 to 12 replaced the reviewed bank, set a CI threshold to an impossible
0 and shipped unfinished UI. A four-seat planning panel wrote v0 (PR 23). The committee reviewed it
(`docs/reviews/REVIEW-2026-12-19-plan.md`): three seats, all "pass with conditions". The red team found that a PR
could rewrite its own CI, that identity was self-declared, and that `agent/`, `feat/` and `fix/` still auto-merged.

## Decision
Adopt ROADMAP 1.0.0 and RULEBOOK 1.0.0 with every committee finding answered. Add `governance.yml`
(`pull_request_target`, main's code, API reads only) running `scripts/governance/check-pr.mjs`: Agent and Roadmap
fields, protected paths need an accepted ADR, tests may only grow, content delta against main (25 changed, 0 removed,
floors), progress-log line, rulebook version. It also owns auto-merge, replacing `pr-auto-merge.yml`: on only for
known tool prefixes with a passing check and no protected paths. Add the copy lint, the PR template, pointer files for
each AI tool and a content licence. Antigravity returns on probation without GitHub credentials (RB-1.16).

## Alternatives considered
- Prose rules only (v0): the red team showed every fence could be bypassed by the PR it judged.
- Checks inside `ci.yml`: they run the PR's own copy, so a PR could edit them.
- A hash ledger of every item: stronger, but the PR can regenerate it; comparing against main in a job the PR can't
  edit gives the same protection now. The ledger stays planned (P0.1b).

## Consequences
PRs that touch protected paths no longer auto-merge; Jay or a T3 tool merges them after review. Content PRs need a
`## Review` section. The check only blocks merges once Jay adds `governance` as a required check in ruleset
29901292 (blocked from the cloud container); until then it switches auto-merge off on failure. Roll back by reverting
this PR.

## Review
| Reviewer | Seat | Verdict | Note |
| --- | --- | --- | --- |
| Committee seat EC (Opus 5.5 subagent) | EC | approve with conditions | Conditions applied in roadmap P0 (EC-1 to EC-9). |
| Committee seat RT (Opus 5.5 subagent) | RT | approve with conditions | RT-1, RT-2, RT-3, RT-6 closed here; ruleset step listed for Jay. |
| Committee seat DS (Opus 5.5 subagent) | DS | approve with conditions | RB-2.12 to 2.16, RB-3.12 to 3.16 adopted; DS-2, DS-3 scheduled before P1 redesign and P2. |

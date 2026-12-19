---
id: ADR-0013
title: Evaluate governance evidence offline
status: proposed
date: 2026-12-20
proposer: codex/gpt-6
roadmap: P0.1
paths: [scripts/governance/check-pr.mjs, scripts/governance/banks.mjs, scripts/governance/standards.mjs, docs/governance/proposed-policy.json, tests/unit/governance.test.mjs, tests/unit/governance-banks.test.mjs, tests/unit/governance-standards.test.mjs]
jay_required: true
---

## Scope

Evaluate an explicitly supplied policy, two public PR snapshots, the changed-file list and
documents from the merge base and head. Report inconsistencies for review. Keep this
proposal separate from adoption of the rulebook, tool tiers and repository settings.
No workflow loads this policy. The module has no network client, credentials, event
handler or merge output. Tests use the existing repository and decision records.

The caller must independently verify the merge base, document contents, complete
patches and reviewer identities. Matching text cannot authenticate an approval.
The proposed path patterns and limits do not change live enforcement.

An offline replay of #26 and #27 flagged the conditional review records.
The #40 replay reported missing provenance. Item edits always require a
separate ledger and review check. The proposed branch rules also flag the
existing draft/ and review/ branch prefixes, including this proposal's own
review branch. Resolve that policy difference before considering activation.

Supply any earlier decision cited by ID in the PR with the reviewed documents.
Changed or removed decisions supersede their earlier versions. Explicit paths
limit coverage. Independently confirm that any quotation is authentic and
applies to this change. A covered test still receives the same review checks.
The offline threshold diagnostic looks for a line per changed setting giving
its full dotted name followed by a numeric baseline. This convention is
proposed only. It cannot validate the measurement itself.

## Preserved work

| Original | Extracted here | Remains separate |
| --- | --- | --- |
| #26 `claude/project-thread-qw7cp3@81ceddd` | Decision records, path checks, bank limits | Roadmap, committee, rulebook and adoption vote |
| #27 `codex/restore-claude@3239d0d` | Shared checker logic | Android design, calendar, build and copy reconciliation, descendants |
| #51 `codex/governance-recheck@5a91933` | Aggregate content checks and snapshot comparison | Network retrieval, verified merge-base selection and action-time recheck |
| #58 `codex/governance-metadata@78bd268` | Branch, repository and metadata comparison | Privileged operations and live event handling |
| #65 `codex/governance-outcomes@3789284` | Explicit review verdicts | Trusted module resolution, workflow outcomes and mutation failures |

Keep every original branch. Conditional votes on ADR-0001 provide no approval here.
Preserve the closed #30 and #35 branch tips used by #31 and #36.

## Alternatives and rollback

Activating the full stack would couple policy review to production controls. Retain
existing checks instead. Reverting this proposal removes the offline module and its
tests without changing workflow permissions, required checks or deployment behavior.

## Review

Independent review and an explicit owner decision are pending. Activation would need
a separate reviewed change with current-head checks and a deployment plan.

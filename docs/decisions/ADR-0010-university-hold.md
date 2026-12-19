# ADR-0010 · University source checks and ingestion hold

Status: proposed. No acceptance, rights clearance or release authority.
jay_required: true
paths: scripts/build.mjs, scripts/content-check.mjs, tests/unit/university-hold.test.mjs

## Context

Reconciliation of #70 at 5c2e2a9c47981ac0d5b88a966b94596f832f7ad5 against main
59611ff8b918e55b059f595d6b981136daafc96c. The common ancestor was 616e3b0.
The earlier ADR-0002 number also identifies the Shadow cohort decision in the other local stack.
Use 0010 for this narrower proposal. No earlier review verdict applies to it.

## Proposed scope

1. Keep RB-0.2 in force. Block the university directory before the build reads any items.
   Candidate metadata rules for institution-hosted open sources remain dormant during the hold.
2. Reject absent, unclear, restricted and non-commercial licences. The candidate allowlist covers
   CC BY, CC BY-SA and verified Australian public domain labels. A label cannot prove reuse rights.
   Verify the actual licence, commercial permission, third-party exclusions, authorship, attribution
   and applicable share-alike terms per item before any future consideration.
3. Keep date, supervised assessment, source text exclusion, provenance, item shape,
   originality and per-paper constraints from the proposal. Require independent reviewers and
   full review records. Metadata checks alone cannot prove originality or reviewer independence.
4. Any exception requires Jay's explicit approval under RB-9.3, the required legal and integrity
   review and a separately reviewed gate change. No recalls, current assessments or college exceptions.

## Exclusions and alternatives

Do not carry content/uni/items.json (25 records) or the associated bank floor from
tests/unit/content.test.mjs. The original PR retains both. Do not import its changes to
docs/RULEBOOK.md or proposed docs/decisions/ADR-0002-university-past-questions.md.
The reported combined review roles and extract-based scores do not establish full review evidence.
The new build guard replaces the unconditional import in scripts/build.mjs. Existing main validation
stays intact. Reconcile HANDOFF.md and docs/PROGRESS_LOG.md with entries describing the hold only.

## Verification and rollback

Run `npm run build` then `node --test tests/unit/university-hold.test.mjs`.
The [hold checks](../../tests/unit/university-hold.test.mjs) inspect actual source paths and built data.
They do not establish that any proposed metadata validation is sufficient to permit imports.
A directory named content/uni must stop the build even if empty. No route, public data, Worker,
database or dependency changes. Reverting this patch restores the previous build without authorising ingestion.

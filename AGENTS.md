# AGENTS.md

Every AI tool (Claude, Codex, Cursor, Grok, Copilot, Google Antigravity, others) and every human starts here.

**Read in this order:** 1) the banner and Jay's brief in `HANDOFF.md` 2) the current phase in `docs/ROADMAP.md` and
the item you will work on 3) §0 of `docs/RULEBOOK.md` plus the sections for your change 4) the last 10 lines of
`docs/PROGRESS_LOG.md` and the newest file in `docs/reviews/` 5) open PRs, so you don't collide.

**Precedence when they disagree:** 1) Jay's latest words in a PR or project thread 2) RULEBOOK §0 3) Jay's brief in
HANDOFF 4) the rest of the RULEBOOK 5) the ROADMAP 6) everything else.

**Every PR** (checked by the `governance` job, which runs from main and can't be changed by your PR):
- Branch prefix names your tool: `claude/`, `codex/`, `cursor/`, `grok/`, `copilot/`, `antigravity/`, `jay/`.
- Body has `Agent: <tool>/<model>` and `Roadmap: <one item id or M>` at the top; use `.github/pull_request_template.md`.
- One roadmap item per PR. Add one line to `docs/PROGRESS_LOG.md`.
- Protected paths (`docs/governance/trust.json`) change only with an accepted ADR in `docs/decisions/` covering them.
- **Thresholds:** any change to `tests/standards.json`, looser or tighter, needs an ADR naming the key and quoting the
  measured baseline. Never set a threshold the shipped content can't meet.
- Tests may be added, never removed or weakened, without an ADR.
- Content: at most 25 items added or changed per PR, none removed, a `## Review` section in the body. Content comes
  only from the AI panel pipeline (RB-5.7), never written ad hoc.
- No "done" without evidence. Never weaken a test to get green.

**Antigravity** works without GitHub credentials; Claude or Codex reviews its patch and opens the PR (RB-1.16).

Quick reference: `npm ci && npm run dev` (http://localhost:8788); `npm test` before every push. Delete your temp files.

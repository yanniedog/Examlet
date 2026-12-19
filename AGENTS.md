# AGENTS.md

Every AI tool (Claude, Codex, Cursor, Grok, Copilot, Google Antigravity, others) reads `HANDOFF.md` before doing
anything. It holds Jay's instructions, the current phase and top 3, the rules for every tool, and what is still open.
Then read `docs/ROADMAP.md` (current phase) and `docs/RULEBOOK.md` (draft standards).

Quick reference:
- `npm ci && npm run dev` (http://localhost:8788), `npm test` before every push.
- Branch prefix names your tool (`claude/`, `codex/`, `cursor/`, `grok/`, `copilot/`, `antigravity/`, `jay/`; `feat/` and `fix/` only with an `Agent:` line, see RB-1.4). PR body
  starts with `Agent: <tool>/<model>` and `Roadmap: <id>`. One roadmap item per PR. Resolve every review conversation.
- Never weaken a test to get green. Change thresholds only in `tests/standards.json`, in a PR that says why.
- Antigravity is on probation: small UI or test PRs only, no content or protected files, screenshots, no auto-merge.
- Append one line to `docs/PROGRESS_LOG.md` per session. Delete your temp files.

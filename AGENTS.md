# AGENTS.md

Read `HANDOFF.md` before doing anything. It holds the rules (cost, content, privacy, workflow, tidiness),
the architecture, how to run and deploy, the decisions so far and the roadmap.

Quick reference:
- `npm ci && npm run dev` (http://localhost:8788), `npm test` before every push.
- Work on a branch (`claude/`, `codex/`, `cursor/`, `agent/`, `feat/` or `fix/`), open a PR into `main`, resolve every review conversation.
- Never weaken a test to get green. Change thresholds only in `tests/standards.json`, in a PR that says why.
- Append one line to `docs/PROGRESS_LOG.md` per session. Delete your temp files.

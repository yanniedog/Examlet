# AGENTS.md

## Cursor Cloud specific instructions

Examlet is a single Cloudflare Worker (`workers/api.js`) that serves both the static
frontend (root `*.html`, `css/`, `js/`) via Workers Static Assets and a JSON API under
`/api/*`, backed by a local D1 database. Frontend and API run on the **same origin**
(`http://localhost:8787`), which the magic-link login flow depends on (it redirects to
`${origin}/#token=...`).

### Running the app (dev)
- Dependencies are installed by the startup update script (`npm install`). Wrangler is a local devDependency.
- Initialize the local D1 schema before first run (and after wiping local state): `npm run db:init`.
- Start the dev server: `npm run dev` (serves everything on `http://localhost:8787`).
- There is no separate build step; there are no automated tests or lint config in this repo.

### Non-obvious gotchas
- **Local D1 state lives in `/tmp/examlet-state`, not the default `.wrangler/`.** This is
  intentional: `[assets] directory = "./"` makes wrangler watch the repo root, and the
  default `.wrangler/state` writes there cause an infinite dev-server reload loop. Both
  `npm run dev` and `npm run db:init` pass `--persist-to /tmp/examlet-state`; keep them in
  sync. `/tmp` is ephemeral, so re-run `npm run db:init` after a reboot.
- **D1 enforces foreign keys.** `questions.subject_id`, `subjects.institution_id`, etc. must
  reference existing rows. There is no API to create institutions/subjects, so seed them
  directly, e.g.:
  `wrangler d1 execute examlet-db --local --persist-to /tmp/examlet-state --command "INSERT OR IGNORE INTO institutions (id,name,country) VALUES ('inst-usyd','University of Sydney','AU'); INSERT OR IGNORE INTO subjects (id,name,institution_id) VALUES ('subj-cs101','Computer Science 101','inst-usyd');"`
- **Magic-link login is passwordless with no email delivery.** `POST /api/auth/login` logs
  the magic link to the wrangler dev console (grep `MAGIC LINK:` in the dev output). Visiting
  that URL hits `/api/auth/verify`, which redirects to `/#token=<jwt>`.
- **Pre-existing bug: browser UI login does not persist the session.** `handleTokenRedirect()`
  in `js/app.js` parses the fragment with `hash.split('=')[1]`, which truncates JWTs whose
  base64 payload ends in `=` padding; the truncated token then fails `/api/user/me` (401) and
  the app clears it. The Worker API is fine with a valid `Bearer` token. To drive an
  authenticated session in the browser, set a valid JWT directly, e.g. in DevTools:
  `localStorage.setItem('examlet_token', '<jwt from the #token fragment>')` then reload.
  This is application code, not an environment issue — do not "fix" it as part of setup.
- `.assetsignore` excludes `node_modules`, `.git`, `workers/`, config, etc. from the assets
  the Worker serves; keep it updated if new non-static top-level paths are added.
- The submit form in `js/app.js` posts `subject_name` while the API expects `subject_id`, so
  a UI submission falls back to a client-side "Local Demo" success without persisting. Use
  the API directly (`POST /api/questions` with a valid `subject_id`) to persist a question.

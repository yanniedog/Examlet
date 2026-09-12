# AGENTS.md

## Development instructions

Examlet is a single Cloudflare Worker (`workers/api.js`) that serves both the static
frontend (root `*.html`, `css/`, `js/`) via Workers Static Assets and a JSON API under
`/api/*`, backed by a local D1 database. Frontend and API run on the **same origin**
(`http://localhost:8787`), which the magic-link login flow depends on (it redirects to
`${origin}/#token=...`).

### Running the app (dev)
- Use Node.js 22 or newer. Install the locked dependencies with `npm ci`. Wrangler is a local devDependency.
- Initialize the local D1 schema before first run (and after wiping local state): `npm run db:init`.
- Start the dev server: `npm run dev` (serves everything on `http://localhost:8787`).
- Run `npm run build` to prepare public assets. Run `npm test` for the stale-asset rebuild regression check.

### Non-obvious gotchas
- **Local D1 state lives in `.wrangler/state`.** Both dev and
  db:init use this portable persistent path. It survives reboots and `npm ci`. If migrating from the earlier node_modules path, copy that state to `.wrangler/state` before reinstalling dependencies.
- **Only `.assets-build` is served as static assets.** `npm run build` copies
  the public HTML, CSS, JavaScript and logo using an explicit file allowlist,
  replacing the previous generated directory so removed files cannot remain public.
  Add new public files to `scripts/build-assets.mjs` explicitly.
  `npm run dev` builds assets first; rerun the build after frontend edits.
  Backend files, credentials and logs stay outside the public directory.
  This also avoids watching Wrangler's own state and triggering reload loops.
- **D1 enforces foreign keys.** `questions.subject_id`, `subjects.institution_id`, etc. must
  reference existing rows. There is no API to create institutions/subjects, so seed them
  directly, e.g.:
  `wrangler d1 execute examlet-db --local --persist-to .wrangler/state --command "INSERT OR IGNORE INTO institutions (id,name,country) VALUES ('inst-usyd','University of Sydney','AU'); INSERT OR IGNORE INTO subjects (id,name,institution_id) VALUES ('subj-cs101','Computer Science 101','inst-usyd');"`
- **Magic-link login is passwordless with no email delivery.** `POST /api/auth/login` logs
  the magic link to the wrangler dev console (grep `MAGIC LINK:` in the dev output). Visiting
  that URL hits `/api/auth/verify`, which redirects to `/#token=<jwt>`.
- **Pre-existing bug: browser UI login does not persist the session.** `handleTokenRedirect()`
  in `js/app.js` parses the fragment with `hash.split('=')[1]`, which truncates JWTs whose
  base64 payload ends in `=` padding; the truncated token then fails `/api/user/me` (401) and
  the app clears it. The Worker API is fine with a valid `Bearer` token. To drive an
  authenticated session in the browser, set a valid JWT directly, e.g. in DevTools:
  `localStorage.setItem('examlet_token', '<jwt from the #token fragment>')` then reload.
  This is application code, not an environment issue â€” do not "fix" it as part of setup.
- The submit form in `js/app.js` posts `subject_name` while the API expects `subject_id`, so
  a UI submission falls back to a client-side "Local Demo" success without persisting. Use
  the API directly (`POST /api/questions` with a valid `subject_id`) to persist a question.

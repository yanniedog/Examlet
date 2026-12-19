// Local server that behaves like the Cloudflare deployment: static assets from dist/
// (with _headers, clean URLs and 404.html), and /api/* handled by the real Worker code
// over a node:sqlite D1 stand-in. Usage: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker/index.js';
import { createD1 } from './d1-shim.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.argv[2] || process.env.PORT || 8788);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

export function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) { cur = { pattern: line.trim(), headers: {} }; rules.push(cur); continue; }
    const i = line.indexOf(':');
    cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return rules;
}
const headerRules = existsSync(join(DIST, '_headers')) ? parseHeaders(readFileSync(join(DIST, '_headers'), 'utf8')) : [];
const headersFor = (path) => Object.assign({}, ...headerRules
  .filter((r) => new RegExp(`^${r.pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(path)).map((r) => r.headers));

const env = {
  DB: createD1(ROOT),
  WRITES: 'on',
  WRITE_LIMIT: null,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  SESSION_SECRET: process.env.SESSION_SECRET || '',
};
const ctx = { waitUntil() {} };

function resolve(pathname) {
  if (pathname.endsWith('/') && pathname !== '/') return { redirect: pathname.slice(0, -1) };
  if (pathname.endsWith('.html')) return { redirect: pathname === '/index.html' ? '/' : pathname.slice(0, -5) };
  const candidates = pathname === '/' ? ['index.html'] : [pathname.slice(1), `${pathname.slice(1)}.html`];
  for (const c of candidates) {
    const f = join(DIST, c);
    if (f.startsWith(DIST) && existsSync(f) && statSync(f).isFile()) return { file: f };
  }
  return { file: join(DIST, '404.html'), status: 404 };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);
  if (url.pathname.startsWith('/api/')) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
    const r = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body }), env, ctx);
    const headers = Object.fromEntries([...r.headers].filter(([k]) => k.toLowerCase() !== 'set-cookie'));
    const cookies = typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [];
    if (cookies.length) headers['set-cookie'] = cookies;
    res.writeHead(r.status, headers);
    res.end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  const { file, status = 200, redirect } = resolve(decodeURIComponent(url.pathname));
  if (redirect) { res.writeHead(307, { location: redirect + url.search }); res.end(); return; }
  res.writeHead(status, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', ...headersFor(url.pathname) });
  res.end(readFileSync(file));
});
server.listen(PORT, () => console.log(`Examlet on http://localhost:${PORT}`));

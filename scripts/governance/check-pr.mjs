// Governance check for pull requests (RULEBOOK RB-0.9, RB-1.4 to RB-1.8, RB-5.6, RB-9.1).
// Runs from main's copy via .github/workflows/governance.yml (pull_request_target). It never checks out or runs the
// PR's code: it reads the PR body, file list and changed files through the GitHub API. No dependencies.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') { re += '.*'; i++; if (glob[i + 1] === '/') i++; }
    else if (c === '*') re += '[^/]*';
    else re += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}
export const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path));

// Minimal front matter reader for ADRs: key: value and key: [a, b] lines between --- fences.
export function frontMatter(md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) continue;
    const v = kv[2].trim();
    out[kv[1]] = v.startsWith('[') ? v.slice(1, -1).split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean) : v;
  }
  return out;
}

export function field(body, name) {
  const m = (body || '').match(new RegExp(`^\\s*${name}:\\s*(.+)$`, 'mi'));
  return m ? m[1].trim() : '';
}

function idsOf(json, list) {
  const arr = JSON.parse(json)[list];
  if (!Array.isArray(arr)) throw new Error(`no "${list}" array`);
  return new Map(arr.map((it) => [it.id, JSON.stringify(it)]));
}

// Pure evaluation, unit-tested in tests/unit/governance.test.mjs.
// ctx: { body, branch, files: [{ filename, status, deletions, previous_filename }], trust, roadmap,
//        head: { [path]: text }, base: { [path]: text } } where head/base hold ADRs, banks and the rulebook.
export function evaluate(ctx) {
  const errors = [];
  const notes = [];
  const { trust, files } = ctx;
  const prefix = (ctx.branch.split('/')[0] || '').toLowerCase();
  const owner = prefix === trust.owner_prefix;
  const paths = files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean));

  // RB-1.4 identity fields
  const agent = field(ctx.body, 'Agent');
  const roadmap = field(ctx.body, 'Roadmap');
  if (!owner) {
    if (!agent) errors.push('RB-1.4: PR body needs an "Agent: <tool>/<model>" line.');
    else if (trust.tools[prefix] && !agent.toLowerCase().startsWith(prefix)) errors.push(`RB-1.4: branch prefix "${prefix}/" does not match "Agent: ${agent}".`);
    if (!trust.tools[prefix]) notes.push(`Branch prefix "${prefix}/" is not a known tool prefix, so this PR never auto-merges (RB-1.4).`);
  }

  // RB-0.9 roadmap id
  const rid = (roadmap.match(/^(M|P\d+\.\d+[a-z]?)\b/) || [])[1];
  if (!rid) errors.push('RB-0.9: PR body needs "Roadmap: <id>" naming a roadmap item (e.g. P0.4) or M for maintenance.');
  else if (rid !== 'M' && !new RegExp(`\\*\\*${rid.replace('.', '\\.')}[ *]`).test(ctx.roadmap)) errors.push(`RB-0.9: roadmap item ${rid} is not in docs/ROADMAP.md.`);

  // ADRs added or edited in this PR
  const adrs = files.filter((f) => /^docs\/decisions\/ADR-\d{4}-[\w-]+\.md$/.test(f.filename) && f.status !== 'removed')
    .map((f) => ({ file: f.filename, fm: frontMatter(ctx.head[f.filename] || '') }));
  const accepted = adrs.filter((a) => a.fm.status === 'accepted');
  const covered = (p) => accepted.some((a) => Array.isArray(a.fm.paths) && matchesAny(p, a.fm.paths));
  const jayRequired = accepted.some((a) => a.fm.jay_required === 'true');
  if (jayRequired && !field(ctx.body, 'Jay-approved')) errors.push('RB-9.3: an ADR here sets jay_required: true, so the PR body needs a "Jay-approved:" line quoting Jay.');

  // RB-1.6 protected paths
  const banks = trust.content_banks;
  const protectedHit = [...new Set(paths.filter((p) => matchesAny(p, trust.protected_paths)))];
  for (const p of protectedHit) if (!covered(p)) errors.push(`RB-1.6: ${p} is protected. Add an accepted ADR in docs/decisions/ whose paths: cover it.`);

  // Tests may grow, not shrink (RB-0.6)
  for (const f of files) {
    if (matchesAny(f.filename, trust.no_removed_lines) && (f.deletions > 0 || f.status === 'removed') && !covered(f.filename)) {
      errors.push(`RB-0.6: ${f.filename} removes or changes existing test lines. Tests may only be added unless an accepted ADR covers the file.`);
    }
  }

  // RB-5.6 content delta against main
  let contentChanged = 0;
  for (const [path, cfg] of Object.entries(banks)) {
    if (!paths.includes(path)) continue;
    let before, after;
    try {
      before = idsOf(ctx.base[path], cfg.list);
      after = ctx.head[path] == null ? new Map() : idsOf(ctx.head[path], cfg.list);
    } catch (e) { errors.push(`RB-5.6: could not read ${path}: ${e.message}`); continue; }
    const removed = [...before.keys()].filter((id) => !after.has(id));
    const changed = [...after.keys()].filter((id) => before.get(id) !== after.get(id));
    contentChanged += changed.length;
    const byAdr = covered(path);
    if (removed.length && !byAdr) errors.push(`RB-5.6: ${path} removes ${removed.length} item(s) (${removed.slice(0, 5).join(', ')}). Removal needs an accepted ADR covering ${path}.`);
    if (after.size < cfg.floor && !byAdr) errors.push(`RB-5.6: ${path} would hold ${after.size} items, below the floor of ${cfg.floor}.`);
    if (changed.length) notes.push(`${path}: ${changed.length} item(s) added or changed.`);
  }
  if (contentChanged > trust.content_max_changed_per_pr && !Object.keys(banks).some((p) => paths.includes(p) && covered(p))) {
    errors.push(`RB-5.6: ${contentChanged} items added or changed; the limit is ${trust.content_max_changed_per_pr} per PR. Split it, or add an accepted ADR.`);
  }
  if (contentChanged && !/^#+\s*Review\b/mi.test(ctx.body || '')) errors.push('RB-5.6: content changed, so the PR body needs a "## Review" section (ids, panel roles, verdicts, sources checked).');

  // RB-1.8 progress log
  if (!owner && !files.some((f) => f.filename === 'docs/PROGRESS_LOG.md' && f.status !== 'removed')) {
    errors.push('RB-1.8: add one line to docs/PROGRESS_LOG.md.');
  }

  // RB-9.1 rulebook version
  if (paths.includes('docs/RULEBOOK.md')) {
    const v = (t) => ((t || '').match(/^Version:\s*(\S+)/m) || [])[1];
    if (v(ctx.base['docs/RULEBOOK.md']) === v(ctx.head['docs/RULEBOOK.md'])) errors.push('RB-9.1: docs/RULEBOOK.md changed but its Version: line did not.');
  }

  return { errors, notes, protectedHit, autoMergeOk: errors.length === 0 && protectedHit.length === 0 && !!trust.tools[prefix]?.auto_merge };
}

// ---- GitHub plumbing (only when run as a script) ----
async function gh(path, accept = 'application/vnd.github+json') {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept, 'x-github-api-version': '2022-11-28', 'user-agent': 'examlet-governance' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return accept.endsWith('raw') ? res.text() : res.json();
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const num = process.env.PR_NUMBER;
  const pr = await gh(`/repos/${repo}/pulls/${num}`);
  const files = [];
  for (let page = 1; page < 30; page++) {
    const batch = await gh(`/repos/${repo}/pulls/${num}/files?per_page=100&page=${page}`);
    files.push(...batch);
    if (batch.length < 100) break;
  }
  const trust = JSON.parse(readFileSync('docs/governance/trust.json', 'utf8'));
  const raw = (path, ref) => gh(`/repos/${repo}/contents/${encodeURI(path)}?ref=${ref}`, 'application/vnd.github.raw');
  const want = new Set([...files.map((f) => f.filename).filter((p) => p.startsWith('docs/decisions/') || p === 'docs/RULEBOOK.md'), ...Object.keys(trust.content_banks)]);
  const head = {}; const base = {};
  for (const p of want) {
    if (!files.some((f) => f.filename === p)) continue;
    head[p] = await raw(p, pr.head.sha);
    base[p] = await raw(p, pr.base.sha);
  }
  const roadmap = (await raw('docs/ROADMAP.md', pr.head.sha)) || '';
  const r = evaluate({ body: pr.body || '', branch: pr.head.ref, files, trust, roadmap, head, base });
  for (const n of r.notes) console.log(`note: ${n}`);
  if (r.protectedHit.length) console.log(`protected paths touched: ${r.protectedHit.join(', ')}`);
  for (const e of r.errors) console.log(`::error::${e}`);
  if (process.env.GITHUB_OUTPUT) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_OUTPUT, `auto_merge_ok=${r.autoMergeOk}\n`);
  }
  if (r.errors.length) { console.log(`${r.errors.length} governance problem(s). Rules: docs/RULEBOOK.md`); process.exit(1); }
  console.log('Governance check passed.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.log(`::error::${e.message}`); process.exit(1); });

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
  const lines = (body || '').split(/\r?\n/).filter((line) => line.toLowerCase().startsWith(name.toLowerCase() + ':'));
  return lines.length === 1 ? lines[0].slice(name.length + 1).trim() : '';
}

// Check the documented review table. This validates records, not the real-world identity of an AI reviewer.
export function reviewed(md, fm) {
  const proposer = typeof fm.proposer === 'string' && fm.proposer.toLowerCase();
  if (!proposer || !['true', 'false'].includes(fm.jay_required)) return false;
  const sections = md.split(/^## Review[ \t]*\r?$/m);
  if (sections.length !== 2) return false;
  const approvals = new Set();
  for (const line of sections[1].split(/^## /m)[0].split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const [, name, seat, verdict] = line.trim().toLowerCase().split('|').map((s) => s.trim());
    if (verdict === 'reject') return false;
    if (verdict === 'approve' && /^(ec|rt|ds)$/.test(seat) && name && name !== proposer) approvals.add(name);
  }
  return approvals.size >= 2;
}

export function checkSnapshot(initial, latest, files) {
  if (initial.head.sha !== latest.head.sha || initial.base.sha !== latest.base.sha ||
      initial.body !== latest.body || initial.draft !== latest.draft || latest.state !== 'open') {
    throw new Error('PR changed during governance review. Run again on the latest revision.');
  }
  if (files.length !== latest.changed_files || new Set(files.map((f) => f.filename)).size !== files.length) {
    throw new Error('Incomplete or duplicated changed-file listing. Split large pull requests.');
  }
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
  const owner = prefix === trust.owner_prefix && ctx.isOwner === true;
  const tool = Object.hasOwn(trust.tools, prefix) ? trust.tools[prefix] : undefined;
  const paths = files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean));

  // RB-1.4 identity fields
  const agent = field(ctx.body, 'Agent');
  const roadmap = field(ctx.body, 'Roadmap');
  if (!/^Agent:[^\r\n]+\r?\nRoadmap:/i.test(ctx.body || '') || !/^[\w-]+\/\S+$/.test(agent)) {
    errors.push('RB-1.4: start with Agent: <tool>/<model> and Roadmap: <id> on separate lines.');
  }
  if (tool && (!ctx.branch.includes('/') || agent.toLowerCase().split('/')[0] !== prefix)) {
    errors.push('RB-1.4: branch prefix must match the declared agent exactly.');
  }
  if (prefix === trust.owner_prefix && !owner) errors.push('RB-1.4: owner branch requires the repository owner.');
  if (!tool) notes.push('Unknown tool prefix. Auto-merge disabled.');
  if (prefix === 'antigravity' && paths.some((p) => !/^(src\/(pages|js|css)\/|tests\/|docs\/PROGRESS_LOG\.md$)/.test(p) || matchesAny(p, trust.protected_paths))) {
    errors.push('RB-1.16: probation branches may only change unprotected UI, tests and the progress log.');
  }

  const ids = ctx.roadmap.match(/\bP\d+\.\d+[a-z]?\b/g) || [];
  if (roadmap !== 'M' && !ids.includes(roadmap)) errors.push('RB-0.9: expected exactly one known roadmap item or M, got ' + roadmap);

  // ADRs added or edited in this PR
  const adrs = files.filter((f) => /^docs\/decisions\/ADR-\d{4}-[\w-]+\.md$/.test(f.filename) && f.status !== 'removed')
    .map((f) => ({ file: f.filename, fm: frontMatter(ctx.head[f.filename] || '') }));
  const accepted = adrs.filter((a) => {
    if (a.fm.status !== 'accepted') return false;
    if (reviewed(ctx.head[a.file], a.fm)) return true;
    errors.push('RB-9.2: ' + a.file + ' requires proposer, jay_required, two independent approvals and no rejection.');
    return false;
  });
  const covered = (p) => accepted.some((a) => Array.isArray(a.fm.paths) && matchesAny(p, a.fm.paths));
  const jayRequired = accepted.some((a) => a.fm.jay_required === 'true');
  if (jayRequired && !field(ctx.body, 'Jay-approved')) errors.push('RB-9.3: an ADR here sets jay_required: true, so the PR body needs a "Jay-approved:" line quoting Jay.');

  // RB-1.6 protected paths
  const banks = trust.content_banks;
  const protectedHit = [...new Set(paths.filter((p) => matchesAny(p, trust.protected_paths)))];
  if (protectedHit.length && tool?.tier !== 3) errors.push('RB-1.11: protected paths require a tier 3 tool.');
  for (const p of protectedHit) if (!covered(p)) errors.push(`RB-1.6: ${p} is protected. Add an accepted ADR in docs/decisions/ whose paths: cover it.`);

  // Tests may grow, not shrink (RB-0.6)
  for (const f of files) {
    if (f.previous_filename && matchesAny(f.previous_filename, trust.no_removed_lines) && !covered(f.previous_filename)) {
      errors.push('RB-0.6: renaming a test requires an accepted ADR covering ' + f.previous_filename);
    }
    if (matchesAny(f.filename, trust.no_removed_lines) && (f.deletions > 0 || f.status === 'removed') && !covered(f.filename)) {
      errors.push(`RB-0.6: ${f.filename} removes or changes existing test lines. Tests may only be added unless an accepted ADR covers the file.`);
    }
  }

  // RB-5.6 content delta against main
  let contentChanged = 0, withoutException = 0;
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
    if (!byAdr) withoutException += changed.length;
    if (removed.length && !byAdr) errors.push(`RB-5.6: ${path} removes ${removed.length} item(s) (${removed.slice(0, 5).join(', ')}). Removal needs an accepted ADR covering ${path}.`);
    if (after.size < cfg.floor && !byAdr) errors.push(`RB-5.6: ${path} would hold ${after.size} items, below the floor of ${cfg.floor}.`);
    if (changed.length) notes.push(`${path}: ${changed.length} item(s) added or changed.`);
  }
  if (withoutException > trust.content_max_changed_per_pr) {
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

  return { errors, notes, protectedHit, autoMergeOk: errors.length === 0 && protectedHit.length === 0 && !!tool?.auto_merge };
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

export async function comparisonBase(repo, pr, fetchJson = gh) {
  const diff = await fetchJson(`/repos/${repo}/compare/${pr.base.sha}...${pr.head.sha}?per_page=1`);
  const sha = diff?.merge_base_commit?.sha;
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw new Error('Missing comparison base');
  return sha;
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const num = process.env.PR_NUMBER;
  const pr = await gh(`/repos/${repo}/pulls/${num}`);
  const files = [];
  for (let page = 1; page <= 30; page++) {
    const batch = await gh(`/repos/${repo}/pulls/${num}/files?per_page=100&page=${page}`);
    files.push(...batch);
    if (batch.length < 100 || files.length >= pr.changed_files) break;
  }
  const trust = JSON.parse(readFileSync('docs/governance/trust.json', 'utf8'));
  const raw = (path, ref) => gh(`/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`, 'application/vnd.github.raw');
  const want = new Set([...files.map((f) => f.filename).filter((p) => p.startsWith('docs/decisions/') || p === 'docs/RULEBOOK.md'), ...Object.keys(trust.content_banks)]);
  const head = {}; const base = {};
  const common = await comparisonBase(repo, pr);
  for (const p of want) {
    if (!files.some((f) => f.filename === p || f.previous_filename === p)) continue;
    head[p] = await raw(p, pr.head.sha);
    base[p] = await raw(p, common);
  }
  const roadmap = readFileSync('docs/ROADMAP.md', 'utf8');
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request;
  checkSnapshot(event, pr, files);
  const isOwner = pr.user.login === pr.base.repo.owner.login && pr.head.repo?.full_name === repo;
  const r = evaluate({ body: pr.body || '', branch: pr.head.ref, files, trust, roadmap, head, base, isOwner });
  checkSnapshot(pr, await gh('/repos/' + repo + '/pulls/' + num), files);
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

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
  // Same line only: an empty "Name:" line must not borrow the next line.
  const m = (body || '').match(new RegExp(`^[ \\t]*${name}:[ \\t]*(\\S[^\\r\\n]*)$`, 'mi'));
  return m ? m[1].trim() : '';
}

function section(body, name) {
  const m = (body || '').match(new RegExp(`^#+[ \\t]*${name}\\b[^\\n]*\\n([\\s\\S]*?)(?=^#+[ \\t]|$(?![\\s\\S]))`, 'mi'));
  return m ? m[1].trim() : '';
}

function idsOf(json, list) {
  const arr = JSON.parse(json)[list];
  if (!Array.isArray(arr)) throw new Error(`no "${list}" array`);
  return new Map(arr.map((it) => [it.id, JSON.stringify(it)]));
}

function flatten(obj, prefix = '', out = {}) {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else out[prefix] = JSON.stringify(obj);
  return out;
}

const SKIP = /^\+.*(\b(test|it|describe)\.(skip|only|todo|fixme)\s*\(|\{\s*skip\s*:|\btest\.fixme\s*\()/m;

// Pure evaluation, unit-tested in tests/unit/governance.test.mjs.
// ctx: { body, branch, author, complete, files: [{ filename, status, deletions, previous_filename, patch }], trust,
//        roadmap (base copy), roadmapHead, head: { [path]: text }, base: { [path]: text } }.
export function evaluate(ctx) {
  const errors = [];
  const notes = [];
  const { trust, files } = ctx;
  const prefix = (ctx.branch.split('/')[0] || '').toLowerCase();
  const tool = trust.tools[prefix];
  // Owner exemptions need both the owner's branch prefix and the owner's own GitHub account.
  const owner = prefix === trust.owner_prefix && (ctx.author || '').toLowerCase() === trust.owner_login;
  const paths = [...new Set(files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean)))];
  if (ctx.complete === false) errors.push('RB-1.6: the PR changes more files than the API can list, so it cannot be checked. Split it.');

  // RB-1.4 identity fields
  const agent = field(ctx.body, 'Agent');
  const roadmap = field(ctx.body, 'Roadmap');
  if (prefix === trust.owner_prefix && !owner) errors.push(`RB-1.4: "${prefix}/" branches are for ${trust.owner_login} only.`);
  if (!owner) {
    if (!agent) errors.push('RB-1.4: PR body needs an "Agent: <tool>/<model>" line.');
    else if (tool && agent.split('/')[0].trim().toLowerCase() !== prefix) errors.push(`RB-1.4: branch prefix "${prefix}/" does not match "Agent: ${agent}".`);
    if (!tool) notes.push(`Branch prefix "${prefix}/" is not a known tool prefix, so this PR never auto-merges (RB-1.4).`);
  }

  // ADRs added or edited in this PR. One counts only with status accepted, at least two approve verdicts and no reject
  // in its review table (RB-9.2).
  const adrs = files.filter((f) => /^docs\/decisions\/ADR-\d{4}-[\w-]+\.md$/.test(f.filename) && f.status !== 'removed')
    .map((f) => ({ file: f.filename, text: ctx.head[f.filename] || '', fm: frontMatter(ctx.head[f.filename] || '') }));
  const accepted = [];
  for (const a of adrs) {
    if (a.fm.status !== 'accepted') continue;
    // Rows of the review table: first cell is the reviewer; count distinct reviewers other than the proposer.
    const rows = a.text.split(/\r?\n/).filter((l) => /^\s*\|/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
    const proposer = (a.fm.proposer || '').toLowerCase();
    const others = rows.filter((c) => c[0] && c[0].toLowerCase() !== proposer);
    const approvals = new Set(others.filter((c) => c.slice(1).some((x) => /^approve\b/i.test(x))).map((c) => c[0].toLowerCase())).size;
    const rejects = rows.filter((c) => c.slice(1).some((x) => /^reject\b/i.test(x))).length;
    if (approvals < 2 || rejects) { errors.push(`RB-9.2: ${a.file} is marked accepted but needs at least two "approve" verdicts and no "reject" in its review table.`); continue; }
    accepted.push(a);
  }
  const covered = (p) => accepted.some((a) => Array.isArray(a.fm.paths) && matchesAny(p, a.fm.paths));

  // RB-0.9 roadmap id: exactly one item, checked against main's roadmap (or this PR's, if an accepted ADR covers it).
  const rid = (roadmap.match(/^(M|P\d+\.\d+[a-z]?)$/) || [])[1];
  const rm = paths.includes('docs/ROADMAP.md') && covered('docs/ROADMAP.md') ? ctx.roadmapHead || ctx.roadmap : ctx.roadmap;
  if (!rid) errors.push('RB-0.9: PR body needs "Roadmap: <id>" naming exactly one roadmap item (e.g. P0.4) or M for maintenance.');
  else if (rid !== 'M' && !new RegExp(`(^|[^\\w.])${rid.replace('.', '\\.')}(?![\\w.])`, 'm').test(rm || '')) errors.push(`RB-0.9: roadmap item ${rid} is not in docs/ROADMAP.md on main.`);

  // RB-1.6 protected paths
  const banks = trust.content_banks;
  const protectedHit = paths.filter((p) => matchesAny(p, trust.protected_paths));
  for (const p of protectedHit) if (!covered(p)) errors.push(`RB-1.6: ${p} is protected. Add an accepted ADR in docs/decisions/ whose paths: cover it.`);
  const bankHit = paths.filter((p) => banks[p]);
  if (tool && tool.tier < 2 && (protectedHit.length || bankHit.length)) {
    errors.push(`RB-1.16: ${prefix}/ is on probation and may not change protected paths or content banks (${[...protectedHit, ...bankHit].join(', ')}), ADR or not.`);
  }

  // RB-1.7 thresholds: the covering ADR names each changed key and quotes the measured baseline.
  if (paths.includes('tests/standards.json') && ctx.base['tests/standards.json'] != null) {
    try {
      const before = flatten(JSON.parse(ctx.base['tests/standards.json']));
      const after = flatten(JSON.parse(ctx.head['tests/standards.json'] || '{}'));
      const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => before[k] !== after[k] && !k.startsWith('$comment'));
      const docs = accepted.filter((a) => matchesAny('tests/standards.json', a.fm.paths || [])).map((a) => a.text).join('\n');
      const missing = keys.filter((k) => !docs.includes(k.split('.').pop()));
      if (missing.length) errors.push(`RB-1.7: tests/standards.json changes ${missing.join(', ')}; the covering ADR must name each key.`);
      if (keys.length && !/baseline/i.test(docs)) errors.push('RB-1.7: the threshold ADR must quote the measured baseline.');
    } catch (e) { errors.push(`RB-1.7: could not read tests/standards.json: ${e.message}`); }
  }

  // Tests may grow, not shrink (RB-0.6): no deleted lines, no removals or renames, no added skips.
  for (const f of files) {
    const names = [f.filename, f.previous_filename].filter(Boolean);
    if (!names.some((n) => matchesAny(n, trust.no_removed_lines)) || names.every(covered)) continue;
    if (f.deletions > 0 || f.status === 'removed' || f.status === 'renamed') {
      errors.push(`RB-0.6: ${names.join(' <- ')} removes, renames or changes existing test lines. Tests may only be added unless an accepted ADR covers the file.`);
    } else if (f.patch == null && f.status !== 'unchanged' && /\.(m?js|ts)$/.test(f.filename)) {
      errors.push(`RB-0.6: ${f.filename} is too large for the API to show its diff, so added skips can't be ruled out. Split it.`);
    } else if (SKIP.test(f.patch || '')) {
      errors.push(`RB-0.6: ${f.filename} adds a skipped, focused or todo test.`);
    }
  }

  // RB-5.6 content delta against main. An accepted ADR covering a bank lifts that bank's limits only.
  let capped = 0;
  let total = 0;
  let coveredChanged = false;
  const changedIds = [];
  let bankException = false;
  for (const [path, cfg] of Object.entries(banks)) {
    if (!paths.includes(path)) continue;
    let before, after;
    try {
      before = ctx.base[path] == null ? new Map() : idsOf(ctx.base[path], cfg.list);
      after = ctx.head[path] == null ? new Map() : idsOf(ctx.head[path], cfg.list);
    } catch (e) { errors.push(`RB-5.6: could not read ${path}: ${e.message}`); continue; }
    const removed = [...before.keys()].filter((id) => !after.has(id));
    const changed = [...after.keys()].filter((id) => before.get(id) !== after.get(id));
    changedIds.push(...changed);
    const byAdr = covered(path);
    total += changed.length;
    if (!byAdr) capped += changed.length; else if (changed.length) coveredChanged = true;
    if (removed.length) { if (byAdr) bankException = true; else errors.push(`RB-5.6: ${path} removes ${removed.length} item(s) (${removed.slice(0, 5).join(', ')}). Removal needs an accepted ADR covering ${path}.`); }
    if (after.size < cfg.floor) { if (byAdr) bankException = true; else errors.push(`RB-5.6: ${path} would hold ${after.size} items, below the floor of ${cfg.floor}.`); }
    if (byAdr && changed.length > trust.content_max_changed_per_pr) bankException = true;
    if (changed.length) notes.push(`${path}: ${changed.length} item(s) added or changed.`);
  }
  if (total > trust.content_max_changed_per_pr && coveredChanged) bankException = true;
  if (capped > trust.content_max_changed_per_pr) {
    errors.push(`RB-5.6: ${capped} items added or changed in banks no ADR covers; the limit is ${trust.content_max_changed_per_pr} per PR. Split it, or add an accepted ADR.`);
  }
  if (changedIds.length) {
    const review = section(ctx.body, 'Review');
    if (!review) errors.push('RB-5.6: content changed, so the PR body needs a "## Review" section (ids, panel roles, verdicts, sources checked).');
    else {
      const missing = changedIds.filter((id) => !review.includes(id));
      if (missing.length) errors.push(`RB-5.6: the Review section must list every changed id; missing ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ' …' : ''}.`);
      if (!/\b(pass|fail|approve|reject|accept)/i.test(review) || !/https?:\/\//.test(review)) errors.push('RB-5.6: the Review section needs a verdict per id and the sources checked (links).');
    }
  }

  // RB-9.3 Jay approval: from the ADR's own flag, from the paths it opens, or from a content-bank exception.
  const jayPaths = protectedHit.filter((p) => matchesAny(p, trust.jay_paths || []));
  const jayNeeded = accepted.some((a) => a.fm.jay_required === 'true') || jayPaths.length > 0 || bankException;
  if (jayNeeded && !field(ctx.body, 'Jay-approved')) errors.push(`RB-9.3: this PR needs a "Jay-approved:" line quoting Jay (${jayPaths.length ? jayPaths.join(', ') : bankException ? 'content-bank exception' : 'ADR sets jay_required'}).`);

  // RB-1.8 progress log: a new dated line, not just any edit.
  if (!owner) {
    const f = files.find((x) => x.filename === 'docs/PROGRESS_LOG.md' && x.status !== 'removed');
    if (!f || !/^\+- \d{4}-\d{2}-\d{2} /m.test(f.patch || '')) errors.push('RB-1.8: add one dated line ("- YYYY-MM-DD Tool [id]: …") to docs/PROGRESS_LOG.md.');
  }

  // RB-9.1 rulebook version
  if (paths.includes('docs/RULEBOOK.md')) {
    const v = (t) => ((t || '').match(/^Version:\s*(\S+)/m) || [])[1];
    if (v(ctx.base['docs/RULEBOOK.md']) === v(ctx.head['docs/RULEBOOK.md'])) errors.push('RB-9.1: docs/RULEBOOK.md changed but its Version: line did not.');
  }

  const autoMergeOk = errors.length === 0 && protectedHit.length === 0 && !jayNeeded && !!tool?.auto_merge;
  return { errors, notes, protectedHit, autoMergeOk };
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
  const sha = pr.head.sha;
  const files = [];
  for (let page = 1; page <= 30; page++) {
    const batch = await gh(`/repos/${repo}/pulls/${num}/files?per_page=100&page=${page}`);
    files.push(...batch);
    if (batch.length < 100) break;
  }
  const trust = JSON.parse(readFileSync('docs/governance/trust.json', 'utf8'));
  const raw = (path, ref) => gh(`/repos/${repo}/contents/${encodeURI(path)}?ref=${ref}`, 'application/vnd.github.raw');
  const want = new Set([...files.map((f) => f.filename).filter((p) => p.startsWith('docs/decisions/')), 'docs/RULEBOOK.md', 'tests/standards.json', ...Object.keys(trust.content_banks)]);
  // Compare against the merge base, so items main gained after the branch was cut don't count as this PR's removals.
  const cmp = await gh(`/repos/${repo}/compare/${pr.base.sha}...${sha}`);
  const baseSha = cmp?.merge_base_commit?.sha || pr.base.sha;
  const head = {}; const base = {};
  for (const p of want) {
    if (!files.some((f) => f.filename === p || f.previous_filename === p)) continue;
    head[p] = await raw(p, sha);
    base[p] = await raw(p, baseSha);
  }
  const roadmap = (await raw('docs/ROADMAP.md', pr.base.sha)) || '';
  const roadmapHead = (await raw('docs/ROADMAP.md', sha)) || '';
  const r = evaluate({ body: pr.body || '', branch: pr.head.ref, author: pr.user?.login, complete: files.length === pr.changed_files,
    files, trust, roadmap, roadmapHead, head, base });
  // Everything above was read at one head sha; if the PR moved meanwhile, this result is stale.
  const now = await gh(`/repos/${repo}/pulls/${num}`);
  if (now.head.sha !== sha) r.errors.push(`The PR head moved from ${sha.slice(0, 7)} to ${now.head.sha.slice(0, 7)} during the check; the new run decides.`);
  for (const n of r.notes) console.log(`note: ${n}`);
  if (r.protectedHit.length) console.log(`protected paths touched: ${r.protectedHit.join(', ')}`);
  for (const e of r.errors) console.log(`::error::${e}`);
  if (process.env.GITHUB_OUTPUT) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_OUTPUT, `auto_merge_ok=${r.errors.length === 0 && r.autoMergeOk}\nchecked_sha=${sha}\n`);
  }
  if (r.errors.length) { console.log(`${r.errors.length} governance problem(s). Rules: docs/RULEBOOK.md`); process.exit(1); }
  console.log('Governance check passed.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.log(`::error::${e.message}`); process.exit(1); });

// Offline proposal only. The caller supplies both PR snapshots, the complete
// changed-file list and the trusted merge-base and head documents.
// No network, repository writes, identity verification or merge decisions.
import { checkBanks } from './banks.mjs';
import { checkStandards } from './standards.mjs';

export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') { i++; if (glob[i + 1] === '/') { re += '(?:.*/)?'; i++; } else re += '.*'; }
    else if (c === '*') re += '[^/]*';
    else re += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}
export const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path));

// Minimal front matter reader for ADRs: key: value and key: [a, b] lines between --- fences.
export function frontMatter(md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = Object.create(null);
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv || Object.hasOwn(out, kv[1])) return {};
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
  const rows = sections[1].split(/^#{1,2} /m)[0].split(/\r?\n/)
    .map(line => line.trim()).filter(line => line.startsWith('|'));
  if (!/^\|\s*Reviewer\s*\|\s*Seat\s*\|\s*Verdict\s*\|\s*Note\s*\|?$/i.test(rows[0])) return false;
  if (!/^\|(?:\s*:?-{3,}:?\s*\|){3}\s*:?-{3,}:?\s*\|?$/.test(rows[1])) return false;
  const approvals = new Set();
  for (const line of rows.slice(2)) {
    const [, name, seat, verdict] = line.toLowerCase().split('|').map(s => s.trim());
    if (!name || !/^(ec|rt|ds)$/.test(seat) || !verdict) return false;
    if (/^reject\b/.test(verdict)) return false;
    if (verdict === 'approve' && name !== proposer) approvals.add(name);
  }
  return approvals.size >= 2;
}

export function checkSnapshot(initial, latest, files) {
  const sameRef = (a, b) => a?.repo?.id && a.repo.full_name && a.ref && a.sha && a.repo.id === b?.repo?.id &&
    a.repo.full_name === b.repo.full_name && a.ref === b.ref && a.sha === b.sha;
  if (!initial.node_id || !initial.number || !initial.user?.login || initial.user.login !== latest.user?.login || initial.node_id !== latest.node_id || initial.number !== latest.number ||
      initial.state !== 'open' || !sameRef(initial.head, latest.head) || !sameRef(initial.base, latest.base) ||
      initial.changed_files !== latest.changed_files || initial.body !== latest.body || initial.draft !== latest.draft || latest.state !== 'open') {
    throw new Error('PR changed during governance review. Run again on the latest revision.');
  }
  if (files.some(f => !f.filename) || files.length !== latest.changed_files || new Set(files.map((f) => f.filename)).size !== files.length) {
    throw new Error('Incomplete or duplicated changed-file listing. Split large pull requests.');
  }
}

// A hook receives a TestContext whose local variable name is arbitrary.
// This is a conservative text diagnostic, not a JavaScript parser.
export function hasTestControl(source) {
  return /(?:\.|\[\s*['"])\s*(?:skip|todo|only|fixme)(?:['"]\s*\])?\s*\(/.test(source) ||
    /(?:^|[{,])\s*['"]?(?:skip|todo|only|fixme)['"]?\s*:/.test(source);
}

function addsTestControl(patch) {
  const lines = patch.split(/\r?\n/);
  return lines.some(line => line.startsWith('+') && hasTestControl(line.slice(1)));
}

export function exceedsLineLimit(tier, lines) {
  const limit = { 1: 300, 2: 800, 3: 1500 }[tier];
  return !limit || !Number.isSafeInteger(lines) || lines < 0 || lines > limit;
}

function changedLines(files) {
  const excluded = path => path === 'package-lock.json' ||
    /^tests\/(?:.*\/)?(?:[^/]+-snapshots|baselines|__screenshots__)\/.*\.(?:png|jpe?g|webp)$/i.test(path);
  let total = 0;
  for (const file of files) {
    if (excluded(file.filename) && (!file.previous_filename || excluded(file.previous_filename))) continue;
    for (const n of [file.additions, file.deletions]) {
      if (!Number.isSafeInteger(n) || n < 0) return NaN;
      total += n;
    }
  }
  return total;
}

// Earlier decisions require explicit citation. Never revive a removed or
// superseded decision from the base when the head no longer supplies it.
export function decisionRecords(ctx, paths) {
  const cited = new Set((ctx.latest.body || '').match(/\bADR-\d{4}\b/g) || []);
  const changed = new Set(paths);
  const docs = { ...ctx.base, ...ctx.head };
  const records = [];
  for (const file of Object.keys(docs)) {
    const id = /^docs\/decisions\/(ADR-\d{4})-[\w-]+\.md$/.exec(file)?.[1];
    if (!id || (!changed.has(file) && !cited.has(id))) continue;
    const text = changed.has(file) ? ctx.head[file] : docs[file];
    if (text) records.push({ file, text, fm: frontMatter(text) });
  }
  return records;
}

// Evaluate public pull-request data supplied by the caller.
// ctx: { initial, latest, complete, files: [{ filename, status, additions, deletions, previous_filename, patch }], trust,
//        roadmap (base copy), roadmapHead, head: { [path]: text }, base: { [path]: text } }.
export function evaluate(ctx) {
  const errors = [];
  const notes = [];
  const { trust, files } = ctx;
  checkSnapshot(ctx.initial, ctx.latest, files);
  const { head: source, base: target } = ctx.latest;
  const branch = source.ref;
  const body = ctx.latest.body || '';
  const prefix = (branch.split('/')[0] || '').toLowerCase();
  const agent = field(body, 'Agent');
  const alias = prefix === 'feat' || prefix === 'fix';
  const identity = alias ? agent.split('/')[0].toLowerCase() : prefix;
  const tool = Object.hasOwn(trust.tools, identity) ? trust.tools[identity] : undefined;
  const tier = alias && tool ? Math.min(tool.tier, 2) : tool?.tier;
  if (exceedsLineLimit(tier, changedLines(files))) {
    errors.push('RB-1.5: cannot confirm a valid tier and changed-line count within the per-PR limit.');
  }
  // Owner exemptions need both the owner's branch prefix and the owner's own GitHub account.
  const owner = prefix === trust.owner_prefix && source.repo.id === target.repo.id && (ctx.latest.user?.login || '').toLowerCase() === trust.owner_login;
  const paths = [...new Set(files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean)))];
  if (ctx.complete !== true) errors.push('RB-1.6: the PR changes more files than the API can list, so it cannot be checked. Split it.');

  // RB-1.4 identity fields
  const roadmap = field(body, 'Roadmap');
  if (prefix === trust.owner_prefix && !owner) errors.push(`RB-1.4: "${prefix}/" branches are for ${trust.owner_login} only.`);
  if (!owner) {
    if (!/^Agent:[^\r\n]+\r?\nRoadmap:/i.test(body || '') || !/^[\w-]+\/\S+$/.test(agent) || !branch.includes('/')) {
      errors.push('RB-1.4: start with Agent: <tool>/<model> and Roadmap: <id> on separate lines.');
    }
    if (!agent) errors.push('RB-1.4: PR body needs an "Agent: <tool>/<model>" line.');
    else if (!alias && tool && agent.split('/')[0].trim().toLowerCase() !== prefix) errors.push(`RB-1.4: branch prefix "${prefix}/" does not match "Agent: ${agent}".`);
    if (!tool || (alias && identity === trust.owner_prefix)) {
      errors.push('RB-1.4: use a recognised tool prefix or identify the tool on a feat/ or fix/ branch.');
    }
  }

  const banks = trust.content_banks;
  if (!banks || typeof banks !== 'object' || Array.isArray(banks) || !Object.keys(banks).length) {
    throw new Error('RB-5.6: missing bank policy.');
  }
  const adrs = decisionRecords(ctx, paths);
  const accepted = [];
  for (const a of adrs) {
    if (a.fm.status !== 'accepted') continue;
    if (!reviewed(a.text, a.fm)) {
      errors.push('RB-9.2: ' + a.file + ' requires proposer, jay_required, two independent approvals and no rejection.');
      continue;
    }
    if (!Array.isArray(a.fm.paths) || !a.fm.paths.length) {
      errors.push('RB-1.6: ' + a.file + ' needs explicit paths.');
      continue;
    }
    if (Object.keys(banks).some(path => matchesAny(path, a.fm.paths)) && a.fm.jay_required !== 'true') {
      errors.push('RB-9.3: ' + a.file + ' covers a bank and requires jay_required: true.');
      continue;
    }
    accepted.push(a);
  }
  const covered = (p) => accepted.some((a) => Array.isArray(a.fm.paths) && matchesAny(p, a.fm.paths));

  // RB-0.9 roadmap id: exactly one item, checked against main's roadmap (or this PR's, if an accepted ADR covers it).
  const rid = (roadmap.match(/^(M|P\d+\.\d+[a-z]?)$/) || [])[1];
  const rm = paths.includes('docs/ROADMAP.md') && covered('docs/ROADMAP.md') ? ctx.roadmapHead || ctx.roadmap : ctx.roadmap;
  if (!rid) errors.push('RB-0.9: PR body needs "Roadmap: <id>" naming exactly one roadmap item (e.g. P0.4) or M for maintenance.');
  else if (rid !== 'M' && !new RegExp(`(^|[^\\w.])${rid.replace('.', '\\.')}(?![\\w.])`, 'm').test(rm || '')) errors.push(`RB-0.9: roadmap item ${rid} is not in docs/ROADMAP.md on main.`);

  // RB-1.6 protected paths
  const protectedHit = paths.filter((p) => matchesAny(p, trust.protected_paths));
  for (const p of protectedHit) if (!covered(p)) errors.push(`RB-1.6: ${p} is protected. Add an accepted ADR in docs/decisions/ whose paths: cover it.`);
  if (protectedHit.length && tier !== 3) errors.push('RB-1.11: protected paths require a tier 3 tool.');
  if (identity === 'antigravity' && paths.some((p) => !/^(src\/(pages|js|css)\/|tests\/|docs\/PROGRESS_LOG\.md$)/.test(p) || matchesAny(p, trust.protected_paths))) {
    errors.push('RB-1.16: probation branches may only change unprotected UI, tests and the progress log.');
  }

  const bankHit = paths.filter((p) => banks[p]);
  if (tool && tier < 2 && (protectedHit.length || bankHit.length)) {
    errors.push(`RB-1.16: ${prefix}/ is on probation and may not change protected paths or content banks (${[...protectedHit, ...bankHit].join(', ')}), ADR or not.`);
  }

  // Tests may grow, not shrink (RB-0.6): no deleted lines, no removals or renames, no added skips.
  for (const f of files) {
    const names = [f.filename, f.previous_filename].filter(Boolean);
    if (!names.some((n) => matchesAny(n, trust.no_removed_lines))) continue;
    if (f.deletions > 0 || f.status === 'removed' || f.status === 'renamed') {
      errors.push(`RB-0.6: ${names.join(' <- ')} removes, renames or changes existing test lines. Review all removed lines for weakening.`);
    } else if (f.patch == null && f.status !== 'unchanged' && /\.(m?js|ts)$/.test(f.filename)) {
      errors.push(`RB-0.6: ${f.filename} is too large for the API to show its diff, so added skips can't be ruled out. Split it.`);
    } else if (addsTestControl(f.patch || '')) {
      errors.push(`RB-0.6: ${f.filename} adds a skipped, focused or todo test.`);
    }
  }

  const bankException = checkBanks({ trust, files, paths, ctx, covered, errors, notes });
  checkStandards({ ctx, paths, accepted, files, owner, errors, rid, matchesAny });

  const jayPaths = paths.filter(p => matchesAny(p, trust.jay_paths || []));
  if (accepted.some(a => a.fm.jay_required === 'true') || jayPaths.length || bankException) {
    const quote = field(body, 'Jay-approved');
    const match = /^(?:"([^"]+)"|\u201c([^\u201c\u201d]+)\u201d)$/u.exec(quote);
    if (!(match?.[1] || match?.[2])?.trim()) errors.push('RB-9.3: quote the owner decision on one Jay-approved line.');
    else notes.push('RB-9.3: verify the quoted approval and its scope independently.');
  }

  return { errors, notes, protectedHit };
}

// Offline proposal only. The caller supplies both PR snapshots, the complete
// changed-file list and the trusted merge-base and head documents.
// No network, repository writes, identity verification or merge decisions.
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

function idsOf(json, list) {
  const arr = JSON.parse(json)[list];
  if (!Array.isArray(arr)) throw new Error(`no "${list}" array`);
  const items = new Map();
  for (const item of arr) {
    if (typeof item?.id !== 'string' || !item.id.trim() || items.has(item.id)) {
      throw new Error('missing or duplicate item id');
    }
    items.set(item.id, JSON.stringify(item));
  }
  return items;
}

function flatten(obj, prefix = '', out = {}) {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else out[prefix] = JSON.stringify(obj);
  return out;
}

// A hook receives a TestContext whose local variable name is arbitrary.
// This is a conservative text diagnostic, not a JavaScript parser.
export function hasTestControl(source) {
  return /\.\s*(?:skip|todo|only|fixme)\s*\(|[{,]\s*skip\s*:/.test(source);
}

function addsTestControl(patch) {
  return patch.split(/\r?\n/).some(line => line.startsWith('+') && hasTestControl(line));
}

// Evaluate public pull-request data supplied by the caller.
// ctx: { initial, latest, complete, files: [{ filename, status, deletions, previous_filename, patch }], trust,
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

  // ADRs added or edited in this PR. One counts only with status accepted, at least two approve verdicts and no reject
  // in its review table (RB-9.2).
  const adrs = files.filter((f) => /^docs\/decisions\/ADR-\d{4}-[\w-]+\.md$/.test(f.filename) && f.status !== 'removed')
    .map((f) => ({ file: f.filename, text: ctx.head[f.filename] || '', fm: frontMatter(ctx.head[f.filename] || '') }));
  const accepted = [];
  for (const a of adrs) {
    if (a.fm.status !== 'accepted') continue;
    if (!reviewed(a.text, a.fm)) {
      errors.push('RB-9.2: ' + a.file + ' requires proposer, jay_required, two independent approvals and no rejection.');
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
  const banks = trust.content_banks;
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
    } else if (addsTestControl(f.patch || '')) {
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
    const replaced = changed.filter(id => before.has(id)).length + removed.length;
    if (before.size && replaced > before.size * 0.2) {
      if (byAdr) bankException = true;
      else errors.push(`RB-5.6: more than 20% of ${path} replaced. An accepted ADR is required.`);
    }
    if (changed.length) notes.push(`${path}: ${changed.length} item(s) added or changed.`);
  }
  if (total > trust.content_max_changed_per_pr && coveredChanged) bankException = true;
  if (capped > trust.content_max_changed_per_pr) {
    errors.push(`RB-5.6: ${capped} items added or changed in banks no ADR covers; the limit is ${trust.content_max_changed_per_pr} per PR. Split it, or add an accepted ADR.`);
  }
  if (changedIds.length) {
    const records = files.filter(f => f.status === 'added' && /^docs\/reviews\/content\/RV-[^/]+\.md$/.test(f.filename));
    const ids = new Set(records.flatMap(f => (ctx.head[f.filename] || '').match(/[a-zA-Z0-9_-]+/g) || []));
    const missing = changedIds.filter(id => !ids.has(id));
    if (missing.length) errors.push(`RB-5.6: missing new review records for ${missing.join(', ')}.`);
    if (!ctx.head['content/provenance/ledger.json']) {
      errors.push('RB-5.6: no provenance ledger supplied for the changed bank.');
    }
    // The proposal does not know the final ledger format or attest reviewer identity.
    errors.push('RB-5.6: independent verification required for ledger hashes, roles, verdicts and sources per item.');
  }

  // RB-9.3 Jay approval: from the ADR's own flag, from the paths it opens, or from a content-bank exception.
  const jayPaths = protectedHit.filter((p) => matchesAny(p, trust.jay_paths || []));
  const jayNeeded = accepted.some((a) => a.fm.jay_required === 'true') || jayPaths.length > 0 || bankException;
  if (jayNeeded && !field(body, 'Jay-approved')) errors.push(`RB-9.3: this PR needs a "Jay-approved:" line quoting Jay (${jayPaths.length ? jayPaths.join(', ') : bankException ? 'content-bank exception' : 'ADR sets jay_required'}).`);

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

  return { errors, notes, protectedHit };
}

import { isDeepStrictEqual } from 'node:util';

function idsOf(json, list) {
  if (json == null) return new Map();
  const arr = JSON.parse(json)[list];
  if (!Array.isArray(arr)) throw new Error(`no "${list}" array`);
  const items = new Map();
  for (const item of arr) {
    if (typeof item?.id !== 'string' || !item.id.trim() || items.has(item.id)) {
      throw new Error('missing or duplicate item id');
    }
    items.set(item.id, item);
  }
  return items;
}

export function bankDelta(base, head, list) {
  const before = idsOf(base, list);
  const after = idsOf(head, list);
  const removed = [...before.keys()].filter(id => !after.has(id));
  // JSON object order is immaterial. Array order (including options) is meaningful.
  const changed = [...after.keys()].filter(id => !isDeepStrictEqual(before.get(id), after.get(id)));
  const replaced = changed.filter(id => before.has(id)).length + removed.length;
  return { changed, removed, replaced, previous: before.size, size: after.size };
}

export function bankPolicyErrors(trust) {
  const errors = [];
  const limit = trust?.content_max_changed_per_pr;
  if (!Number.isSafeInteger(limit) || limit < 0) {
    errors.push('RB-5.6: content_max_changed_per_pr must be a non-negative safe integer.');
  }
  const banks = trust?.content_banks;
  if (!banks || typeof banks !== 'object' || Array.isArray(banks) || !Object.keys(banks).length) {
    errors.push('RB-5.6: content_banks must be a non-empty object.');
  } else {
    for (const [path, cfg] of Object.entries(banks)) {
      if (!path.trim() || typeof cfg?.list !== 'string' || !cfg.list.trim() ||
          !Number.isSafeInteger(cfg.floor) || cfg.floor < 0) {
        errors.push(`RB-5.6: ${path} requires a list name and non-negative integer floor.`);
      }
    }
  }
  return errors;
}

export function checkBanks({ trust, files, paths, ctx, covered, errors, notes }) {
  const invalid = bankPolicyErrors(trust);
  if (invalid.length) {
    errors.push(...invalid);
    return false;
  }
  const changedIds = [];
  const uncovered = [];
  let bankException = false;
  for (const [path, cfg] of Object.entries(trust.content_banks)) {
    if (!paths.includes(path)) continue;
    const byAdr = covered(path);
    if (byAdr) bankException = true; // RB-9.3 also applies within ordinary limits.
    let delta;
    try {
      delta = bankDelta(ctx.base[path], ctx.head[path], cfg.list);
    } catch (e) {
      errors.push(`RB-5.6: could not read ${path}: ${e.message}`);
      continue;
    }
    const { changed, removed, replaced, previous, size } = delta;
    if (size < cfg.floor) {
      errors.push(`RB-5.6: ${path} would hold ${size} items, below the floor of ${cfg.floor}.`);
    }
    if (!byAdr) {
      if (changed.length) uncovered.push(path);
      if (removed.length) errors.push(`RB-5.6: ${path} removes ${removed.length} item(s). Removal requires an accepted ADR.`);
      if (replaced > previous * 0.2) errors.push(`RB-5.6: more than 20% of ${path} replaced. An accepted ADR is required.`);
    }
    changedIds.push(...changed);
    if (changed.length) notes.push(`${path}: ${changed.length} item(s) added or changed.`);
  }
  const limit = trust.content_max_changed_per_pr;
  if (changedIds.length > limit && uncovered.length) {
    errors.push(`RB-5.6: ${changedIds.length} items added or changed across all banks exceeds the limit of ${limit} per PR. Split it or supply accepted ADR coverage for ${uncovered.join(', ')}.`);
  }
  if (changedIds.length) {
    const records = files.filter(f => f.status === 'added' && /^docs\/reviews\/content\/RV-[^/]+\.md$/.test(f.filename));
    const ids = new Set(records.flatMap(f => (ctx.head[f.filename] || '').match(/[a-zA-Z0-9_-]+/g) || []));
    const missing = changedIds.filter(id => !ids.has(id));
    if (missing.length) errors.push(`RB-5.6: missing new review records for ${missing.join(', ')}.`);
    if (!ctx.head['content/provenance/ledger.json']) {
      errors.push('RB-5.6: no provenance ledger supplied for the changed bank.');
    }
    errors.push('RB-5.6: independent verification required for ledger hashes, roles, verdicts and sources per item.');
  }
  return bankException;
}

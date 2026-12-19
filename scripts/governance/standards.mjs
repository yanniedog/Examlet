const thresholds = 'tests/standards.json';
const rulebook = 'docs/RULEBOOK.md';

// Arrays are single settings. Require full dotted paths even for duplicate leaf names.
function settings(text) {
  const values = new Map();
  if (text == null) return values;
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Expected a settings object.');
  function visit(obj, prefix) {
    for (const [name, value] of Object.entries(obj)) {
      if (!prefix && name === '$comment') continue;
      const key = prefix + name;
      if (value && typeof value === 'object' && !Array.isArray(value)) visit(value, key + '.');
      else {
        if (values.has(key)) throw new Error('Ambiguous key ' + key);
        values.set(key, JSON.stringify(value));
      }
    }
  }
  visit(data, '');
  return values;
}

export function changedSettings(base, head) {
  const before = settings(base);
  const after = settings(head);
  return [...new Set([...before.keys(), ...after.keys()])].filter(key => before.get(key) !== after.get(key));
}

// One measured value per named setting, e.g. a bullet with the full key followed by "baseline: <number>".
export function baselineKeys(text) {
  const keys = new Set();
  for (const line of text.split(/\r?\n/)) {
    const row = line.match(/^\s*(?:[-*]\s+)?`?([^\s`:]+)`?\s*:?\s+(?:measured\s+)?baseline\s*[:=]\s*(-?\d+(?:\.\d+)?)(?:\s*(?:%|px|ms|s|bytes|kB|MB))?\.?\s*$/i);
    if (row && Number.isFinite(Number(row[2]))) keys.add(row[1]);
  }
  return keys;
}

export function logEntry(line, rid, tools) {
  const row = /^- (\d{4}-\d{2}-\d{2}) ([A-Za-z][\w-]*) \[(M|P\d+\.\d+[a-z]?)\]: (.+)\. Next: (.+)\.$/.exec(line);
  if (!row || row[3] !== rid || !Object.hasOwn(tools, row[2].toLowerCase())) return false;
  const date = new Date(row[1]);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(row[1]) &&
    /[\p{L}\d]/u.test(row[4]) && /[\p{L}\d]/u.test(row[5]);
}

export function declaredVersion(text) {
  const lines = (text ?? '').split(/\r?\n/).filter(line => /^Version:/.test(line));
  return lines.length === 1 ? /^Version:[ \t]+(\S+)/.exec(lines[0])?.[1] : undefined;
}

export function increased(before, after) {
  const valid = /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/;
  if (!valid.test(before) || !valid.test(after)) return false;
  const a = before.split('.').map(BigInt);
  const b = after.split('.').map(BigInt);
  const first = a.findIndex((part, i) => part !== b[i]);
  return first !== -1 && b[first] > a[first];
}

export function checkStandards({ ctx, paths, accepted, files, owner, errors, rid, matchesAny }) {
  if (paths.includes(thresholds)) {
    try {
      const keys = changedSettings(ctx.base[thresholds], ctx.head[thresholds]);
      const evidence = new Set();
      for (const a of accepted) {
        if (Array.isArray(a.fm.paths) && matchesAny(thresholds, a.fm.paths)) {
          for (const key of baselineKeys(a.text)) evidence.add(key);
        }
      }
      const missing = keys.filter(key => !evidence.has(key));
      if (missing.length) errors.push(`RB-1.7: give each changed key a line in a covering ADR as "full.key baseline: <number>". Missing: ${missing.join(', ')}.`);
    } catch (e) { errors.push(`RB-1.7: could not read tests/standards.json: ${e.message}`); }
  }
  if (!owner) {
    const f = files.find(file => file.filename === 'docs/PROGRESS_LOG.md' && file.status !== 'removed');
    const added = (f?.patch || '').split(/\r?\n/).filter(line => line.startsWith('+- '));
    if (!added.some(line => logEntry(line.slice(1), rid, ctx.trust.tools))) {
      errors.push('RB-1.8: add "- YYYY-MM-DD Tool [id]: Change. Next: action." to docs/PROGRESS_LOG.md using this PR’s roadmap id.');
    }
  }
  if (paths.includes(rulebook) && !increased(declaredVersion(ctx.base[rulebook]), declaredVersion(ctx.head[rulebook]))) {
    errors.push('RB-9.1: raise the single Version: major.minor.patch in docs/RULEBOOK.md above the base version.');
  }
}

import { referenceURL } from '../src/js/reference.js';

export function editorialDate(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Australia/Hobart' }).format(now);
}

function validDate(value, today) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function correctionProblems(entries, ids, today = editorialDate()) {
  if (!Array.isArray(entries)) return ['Invalid correction list'];
  return entries.flatMap(entry => {
    if (!ids.has(entry?.item_id) || !validDate(entry.date, today) ||
        typeof entry.change !== 'string' || !entry.change.trim()) {
      return ['Invalid correction for ' + (entry?.item_id ?? 'missing ID')];
    }
    return [];
  });
}

// Offline validation. Editorial review still has to verify the page and its support for the key.
export function referenceProblems(entries, today = editorialDate()) {
  const problems = [];
  for (const { id, sources } of entries) {
    if (!Array.isArray(sources) || !sources.length) {
      problems.push(`${id}: missing sources`);
      continue;
    }
    for (const [index, source] of sources.entries()) {
      const at = `${id} source ${index + 1}`;
      const { url, accessed } = source ?? {};
      if (!referenceURL(url)) problems.push(`${at}: expected a public deep HTTPS link without credentials`);
      if (!validDate(accessed, today)) problems.push(`${at}: invalid access date`);
      for (const field of ['publisher', 'title', 'version']) {
        if (typeof source?.[field] !== 'string' || !source[field].trim()) problems.push(`${at}: missing ${field}`);
      }
    }
  }
  return problems;
}

export function sittingProblems(site) {
  const dates = site.exams.flatMap(exam => exam.sittings ?? []);
  const errors = [];
  for (const sitting of [...dates, site.kfp_sitting]) {
    if (!validDate(sitting?.date, '9999-12-31') ||
        (sitting?.closes !== undefined && !validDate(sitting.closes, '9999-12-31'))) {
      errors.push('Invalid sitting date');
    }
  }
  return errors;
}

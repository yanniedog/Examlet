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

function validInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value.replace('Z', '.000Z');
}

export function sittingProblems(site, today = editorialDate()) {
  const dates = site.exams.flatMap(exam => exam.sittings ?? []);
  const errors = [];
  for (const sitting of [...dates, site.kfp_sitting]) {
    if (!validDate(sitting?.date, '9999-12-31') ||
        (sitting?.closes !== undefined && !validDate(sitting.closes, '9999-12-31'))) {
      errors.push('Invalid sitting date');
      continue;
    }
    if (!validDate(sitting.verified, today) || !validDate(sitting.stale_after, '9999-12-31') ||
        sitting.verified > sitting.stale_after || sitting.verified > sitting.date) {
      errors.push('Invalid sitting verified or stale_after date');
    }
  }
  const { opens, closes } = site.shadow ?? {};
  if (!validInstant(opens) || !validInstant(closes) || opens >= closes) errors.push('Invalid Shadow window');
  return errors;
}

// A sitting is visible through its final current day in Hobart. Keep historical data in the source.
export function publicCalendar(site, today = editorialDate()) {
  const current = row => row.date >= today && row.stale_after >= today;
  const exams = site.exams.map(exam => ({ ...exam, sittings: exam.sittings.filter(current) }));
  return current(site.kfp_sitting) ? { exams, kfp_sitting: site.kfp_sitting } : { exams };
}

// Date.parse can normalise an impossible date. Require the exact UTC round trip.
export function calendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value + 'T00:00:00.000Z';
}

export function shadowInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value.slice(0, -1) + '.000Z';
}

export function orderedWindow(opens, closes) {
  return shadowInstant(opens) && shadowInstant(closes) && opens < closes;
}

export function calendarProblems(site) {
  const problems = [];
  function check(sitting, path) {
    if (!calendarDay(sitting?.date)) problems.push(`${path}.date must be a real YYYY-MM-DD date`);
    for (const field of ['closes', 'verified', 'stale_after']) {
      if (sitting?.[field] !== undefined && !calendarDay(sitting[field])) {
        problems.push(`${path}.${field} must be a real YYYY-MM-DD date`);
      }
    }
  }
  for (const exam of site.exams) {
    exam.sittings.forEach((sitting, index) => check(sitting, `${exam.id}.sittings[${index}]`));
  }
  if (site.kfp_sitting !== undefined) check(site.kfp_sitting, 'kfp_sitting');
  if (!orderedWindow(site.shadow?.opens, site.shadow?.closes)) {
    problems.push('Shadow opens and closes must use YYYY-MM-DDTHH:mm:ssZ with opens strictly before closes');
  }
  if (!calendarDay(site.shadow?.results)) problems.push('shadow.results must be a real YYYY-MM-DD date');
  // inWindow includes the entire closing day, so a single-day form is valid.
  for (const name of ['self_rating', 'study_survey', 'outcome']) {
    const window = site.debrief?.[name];
    if (!calendarDay(window?.opens) || !calendarDay(window?.closes) || window.opens > window.closes) {
      problems.push(`debrief.${name} requires real YYYY-MM-DD dates with opens on or before closes`);
    }
  }
  return problems;
}

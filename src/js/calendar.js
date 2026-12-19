const hobart = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Australia/Hobart' });

export function editorialDate(now = Date.now()) {
  return hobart.format(now);
}

export function currentSitting(row, today = editorialDate()) {
  return row?.date >= today && row.stale_after >= today ? row : undefined;
}

export function nextSitting(exam, today = editorialDate()) {
  return exam?.sittings?.find(row => currentSitting(row, today));
}

// Hobart calendar days can be 23 or 25 hours. Find the boundary once per refresh.
export function nextCalendarDelay(now = Date.now()) {
  const today = editorialDate(now);
  let lo = 0;
  let hi = 25 * 60 * 60 * 1000;
  while (hi - lo > 1) {
    const mid = Math.floor((hi + lo) / 2);
    if (editorialDate(now + mid) === today) lo = mid;
    else hi = mid;
  }
  return hi;
}

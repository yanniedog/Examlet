// Preserve provider calendar days regardless of the visitor's time zone.
const encoder = new TextEncoder();
function dayOnly(value, next = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(d.valueOf()) || d.toISOString().slice(0, 10) !== value) return null;
  if (next) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replaceAll('-', '');
}
function calendarText(value) {
  return value.replaceAll('\\', '\\\\').replace(/\r?\n|\r/g, '\\n')
    .replaceAll(';', '\\;').replaceAll(',', '\\,');
}
function foldLine(line) {
  const parts = [];
  let part = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      parts.push(part);
      part = ' ';
      bytes = 1;
    }
    part += char;
    bytes += size;
  }
  return [...parts, part].join('\r\n');
}
const calendar = document.querySelector('[data-calendar]');
const download = calendar?.querySelector('[data-calendar-download]');
if (download) {
  download.addEventListener('click', () => {
    const events = [];
    const seen = new Set();
    const createdAt = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '') + 'Z';
    for (const entry of calendar.querySelectorAll('[data-calendar-entry]')) {
      const { id, title, start, end, status } = entry.dataset;
      const source = entry.closest('[data-calendar-program]')
        ?.querySelector('[data-calendar-source]')?.href;
      if (!source?.startsWith('https://') || !title || !/^[a-z0-9-]+$/.test(id) ||
          seen.has(id) || !['scheduled', 'conditional'].includes(status)) continue;
      const from = dayOnly(start);
      const through = dayOnly(end, true);
      if (!from || !through || from >= through) continue;
      seen.add(id);
      events.push('BEGIN:VEVENT',
        'UID:' + id + '@examlet.com',
        'DTSTAMP:' + createdAt,
        'DTSTART;VALUE=DATE:' + from,
        'DTEND;VALUE=DATE:' + through,
        'SUMMARY:' + calendarText(title),
        'STATUS:' + (status === 'conditional' ? 'TENTATIVE' : 'CONFIRMED'),
        'DESCRIPTION:Provider date or date range. Check your own appointment.',
        'URL:' + source, 'END:VEVENT');
    }
    const calendarContent = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Examlet//Official exam dates//EN',
      'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', '',
    ].map(foldLine).join('\r\n');
    const blob = new Blob([calendarContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'examlet-australian-exam-dates.ics';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  download.hidden = false;
}

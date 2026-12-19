const DAY = 86400000;
const STEPS = [1, 1, 3, 7, 14, 30];

// Use the same local calendar as the countdown, including across DST.
export const day = (now = Date.now()) => Math.floor(Date.UTC(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()) / DAY);
export function daysLeft(date, now = Date.now()) {
  const local = new Date(now);
  const midnight = Date.UTC(local.getFullYear(), local.getMonth(), local.getDate());
  return (Date.parse(date) - midnight) / DAY;
}

export function schedule(box, mastered, remaining, now = Date.now()) {
  const step = mastered ? Math.min(STEPS.length - 1, (box || 0) + 1) : 0;
  const cap = remaining > 0 ? Math.max(1, Math.floor(remaining / 5)) : Infinity;
  return { box: step, due: day(now) + Math.min(STEPS[step], cap) };
}

export function finalReview(items, history, remaining) {
  if (!(remaining > 0 && remaining <= 2)) return [];
  return items.filter(item => history[item.id]?.confidentMiss);
}

export function reviewState(box, correct, confidence, remaining, now = Date.now()) {
  return {
    ...schedule(box, correct && confidence !== 'Guess', remaining, now),
    confidentMiss: !correct && confidence === 'Sure',
  };
}

export function dueDay(rec, date) {
  if (!rec) return Infinity;
  const at = rec.at ?? rec.last;
  const original = rec.due ?? Infinity;
  if (!Number.isFinite(at) || at <= 1) return original;
  const remaining = daysLeft(date, at);
  const cap = remaining > 0 ? Math.max(1, Math.floor(remaining / 5)) : Infinity;
  return Math.min(original, day(at) + Math.min(cap, STEPS[rec.box] || 1));
}

export function withHistoryLock(write) {
  return globalThis.navigator?.locks?.request
    ? navigator.locks.request('examlet:history', write) : write();
}

const DAY = 86400000;
const STEPS = [1, 1, 3, 7, 14, 30];

// Use the same local calendar as the countdown, including across DST.
export const day = (now = Date.now()) => Math.floor(Date.UTC(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()) / DAY);
export function daysLeft(date, now = Date.now()) {
  if (!date || !Number.isFinite(Date.parse(date))) return null;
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
  // Older clients stored UTC day numbers. Translate their interval onto the local calendar.
  const translated = rec.lastAttempt == null && original > Math.floor(at / DAY)
    ? original + day(at) - Math.floor(at / DAY) : original;
  return Math.min(translated, day(at) + Math.min(cap, STEPS[rec.box] || 1));
}

export function withHistoryLock(write) {
  if (globalThis.navigator?.locks?.request) return navigator.locks.request('examlet:history', write);
  if (!globalThis.indexedDB) return write();
  // A readwrite transaction holds an exclusive store lock during this synchronous update.
  // The transaction does not write any history or identifiers into IndexedDB.
  return new Promise((resolve, reject) => {
    let ran = false;
    function run() {
      if (ran) return;
      ran = true;
      try { resolve(write()); } catch (error) { reject(error); }
    }
    try {
      const open = indexedDB.open('examlet-shadow', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('claims');
      open.onerror = run;
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction('claims', 'readwrite');
          tx.objectStore('claims').count().onsuccess = run;
          tx.onabort = run;
        } catch { run(); }
        finally { db.close(); }
      };
    } catch { run(); }
  });
}

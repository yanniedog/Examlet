// Describe the history used by r1 without changing the model or treating it as a pass probability.
export function evidence(items, history) {
  const groups = new Map();
  let attempts = 0, first = 0, correct = 0;
  for (const item of items) {
    if (!groups.has(item.unit_id)) groups.set(item.unit_id, { id: item.unit_id, name: item.unit, attempts: 0, misses: 0 });
    const rec = history[item.id];
    if (!rec?.seen) continue;
    const group = groups.get(item.unit_id);
    group.attempts += rec.seen;
    group.misses += rec.seen - (rec.right || 0);
    attempts += rec.seen;
    correct += rec.right || 0;
    first++;
  }
  const units = [...groups.values()];
  const covered = units.filter(u => u.attempts).length;
  // Rank the effect of correcting misses in a unit or answering a new unit correctly.
  const weight = 0.6 + 0.4 * covered / units.length;
  const baseline = attempts ? correct / attempts * weight : 0;
  const gain = u => u.attempts ? u.misses / attempts * weight :
    (correct + 1) / (attempts + 1) * (weight + 0.4 / units.length) - baseline;
  const gaps = units.filter(u => !u.attempts || u.misses)
    .sort((a, b) => gain(b) - gain(a) || a.name.localeCompare(b.name)).slice(0, 3);
  return { first, attempts, covered, total: units.length, gaps };
}

// This separates practice from a sitting. Static JSON is public and cannot guarantee secrecy.
export function selectBank(bank, shadow, sitting, now = Date.now()) {
  const ids = shadow.reserved_ids;
  if (ids === undefined) return bank; // The reviewed launch pool has not been assigned yet.
  const close = Date.parse(shadow.closes);
  const open = Date.parse(shadow.opens);
  if (!Array.isArray(ids) || ids.length !== shadow.items || shadow.items !== 50 ||
      !Number.isFinite(open) || !Number.isFinite(close) || close <= open || !Number.isFinite(now)) {
    throw new Error('Invalid Shadow configuration');
  }
  const reserved = new Set(ids);
  const held = bank.items.filter(item => reserved.has(item.id));
  if (reserved.size !== ids.length || held.length !== ids.length || new Set(held.map(i => i.id)).size !== ids.length ||
      held.some(item => item.status !== 'reviewed')) throw new Error('Invalid Shadow pool');
  if (sitting) {
    if (now < open || now > close) throw new Error('Shadow Sitting closed');
    return { ...bank, items: held };
  }
  if (now > close) return bank;
  return { ...bank, items: bank.items.filter(item => !reserved.has(item.id)) };
}

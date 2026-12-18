// Date windows for exam check-in forms, shared by the browser and the API Worker.
// Dates in content/site.json are Australian calendar days. Bounds use AEDT (UTC+11), the
// timezone in force for the January sitting, so a window that closes on 14 Jan really closes
// at 23:59:59 on 14 Jan in Sydney, Melbourne and Hobart: before the exam, never after it.
export const AU_OFFSET = '+11:00';
export const dayStart = (d) => Date.parse(`${d}T00:00:00${AU_OFFSET}`);
export const dayEnd = (d) => Date.parse(`${d}T23:59:59.999${AU_OFFSET}`);
export function inWindow(cfg, now = Date.now()) {
  const t = typeof now === 'number' ? now : now.getTime();
  return t >= dayStart(cfg.opens) && t <= dayEnd(cfg.closes);
}

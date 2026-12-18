// Client-side screen for free-text notes (error reports): no personal details and
// nothing that reads like an exam item. Rule-based, no AI. Patterns from content/legal/guards.json.
import { getData } from './core.js';

const PII = [/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, /\b(?:\+?61|0)[2-478](?:[ -]?\d){8}\b/, /\b\d{3}[ -]?\d{3}[ -]?\d{3}\b/];

export function scoreText(text, detector) {
  return detector.patterns.reduce((s, p) => s + (new RegExp(p.pattern, 'i').test(text) ? p.weight : 0), 0);
}

/** Returns an error message, or '' if the note is fine. */
export async function checkNote(note) {
  const text = String(note || '');
  if (text.length > 280) return 'Keep the note to 280 characters.';
  if (PII.some((re) => re.test(text))) return 'Please remove contact details or other personal information from the note.';
  const detector = await getData('guards');
  if (scoreText(text, detector) >= detector.reject_threshold) return 'That note looks like it describes an exam question. Please describe only the problem with our item.';
  return '';
}

import { createHash } from 'node:crypto';

export function verifyExercise(slug, item, reviews) {
  const digest = createHash('sha256').update(JSON.stringify([slug, item])).digest('hex');
  const review = reviews.items[digest];
  const panel = reviews.panels[review?.panel];
  if ((item.status !== undefined && item.status !== 'reviewed') || review?.status !== 'reviewed' ||
      !panel || !Array.isArray(panel.reviewers) || panel.reviewers.length < 4 ||
      panel.reviewers.some(name => typeof name !== 'string' || !name.trim()) ||
      new Set(panel.reviewers).size !== panel.reviewers.length || !panel.record) {
    throw new Error('Missing or invalid exercise review for ' + slug + ' ' + digest);
  }
}

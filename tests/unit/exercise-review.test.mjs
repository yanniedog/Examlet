import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyExercise } from '../../scripts/exercise-review.mjs';

test('unreviewed, changed or relabelled exercises cannot ship', () => {
  const read = file => JSON.parse(readFileSync(new URL('../../content/' + file, import.meta.url)));
  const reviews = read('exercise-reviews.json');
  const [{ slug, questions: [item] }] = read('practice/english.json');
  verifyExercise(slug, item, reviews);
  for (const patch of [{ status: 'draft' }, { answer: 1 }, { explanation: 'Changed' }]) {
    assert.throws(() => verifyExercise(slug, { ...item, ...patch }, reviews), /exercise review/);
  }
  assert.throws(() => verifyExercise('other', item, reviews), /exercise review/);
  for (const entry of Object.values(reviews.items)) entry.status = 'draft';
  assert.throws(() => verifyExercise(slug, item, reviews), /exercise review/);
  assert.throws(() => verifyExercise(slug, item, { items: {}, panels: {} }), /exercise review/);
});

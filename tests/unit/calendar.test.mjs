import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarDay, calendarProblems, orderedWindow, shadowInstant } from '../../scripts/calendar-check.mjs';
import { readJSON } from '../helpers.mjs';

const site = readJSON('content/site.json');
const { opens, closes } = site.shadow;

test('the published calendar preserves the source sitting dates and Shadow window', () => {
  assert.deepEqual(calendarProblems(site), []);
  const built = readJSON('dist/data/site.json');
  assert.deepEqual(built.exams, site.exams);
  if (Object.hasOwn(site, 'kfp_sitting')) {
    assert.equal(calendarDay(site.kfp_sitting.date), true);
    assert.deepEqual(built.kfp_sitting, site.kfp_sitting);
  } else {
    assert.equal(Object.hasOwn(built, 'kfp_sitting'), false);
  }
  assert.equal(built.shadow.results, site.shadow.results);
  assert.deepEqual(built.debrief, site.debrief);
  assert.equal(built.shadow.opens, opens);
  assert.equal(built.shadow.closes, closes);
});

test('exam days and UTC instants are distinct and the window has positive duration', () => {
  for (const { date } of site.exams.flatMap(exam => exam.sittings)) {
    assert.equal(calendarDay(date), true);
    assert.equal(shadowInstant(date), false);
  }
  for (const instant of [opens, closes]) {
    assert.equal(calendarDay(instant), false);
    assert.equal(shadowInstant(instant), true);
    assert.equal(orderedWindow(instant, instant), false);
  }
  assert.equal(orderedWindow(opens, closes), true);
  assert.equal(orderedWindow(closes, opens), false);
});

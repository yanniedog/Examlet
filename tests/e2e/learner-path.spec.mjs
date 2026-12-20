import { test, expect } from '@playwright/test';
import { dayStart } from '../../src/js/windows.js';

test('AKT learner follows a timed rehearsal into an optional preparation check-in', async ({ page, baseURL }) => {
  const host = new URL(baseURL).hostname;
  expect(['localhost', '127.0.0.1', '[::1]']).toContain(host);
  const writes = [];
  await page.route('**/api/**', async (route) => {
    if (!['GET', 'HEAD'].includes(route.request().method())) {
      writes.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  const site = await (await page.request.get('/data/site.json')).json();
  const survey = site.debrief.study_survey;
  const after = dayStart(survey.opens) + 12 * 60 * 60 * 1000;
  await page.clock.install({ time: new Date(after) });
  await page.goto('/');
  await page.locator('.question .stem').waitFor();
  await page.keyboard.press('A');
  await expect(page.locator('.explain')).toBeVisible();
  await page.getByRole('link', { name: /AKT practice/ }).first().click();
  await page.getByRole('link', { name: /Timed simulation/ }).click();
  await expect(page).toHaveURL(/practice\?mode=exam&n=50/);
  const timer = page.getByRole('timer', { name: 'Time remaining' });
  await expect(timer).toBeVisible();
  const initial = (await timer.innerText()).split(':').reduce((n, s) => n * 60 + Number(s), 0);
  const expectedSeconds = 80 * 60;
  // The exam timer starts before Playwright can observe it; allow up to 10 seconds.
  const startupToleranceSeconds = 10;
  expect(initial).toBeGreaterThanOrEqual(expectedSeconds - startupToleranceSeconds);
  expect(initial).toBeLessThanOrEqual(expectedSeconds);
  await page.clock.fastForward(3000);
  const later = (await timer.innerText()).split(':').reduce((n, s) => n * 60 + Number(s), 0);
  expect(later).toBeLessThan(initial);
  await page.keyboard.press('A');
  await page.getByRole('button', { name: /^Question 50$/ }).click();
  await page.getByRole('button', { name: 'Review and submit' }).click();
  await page.getByRole('button', { name: 'Submit now' }).click();
  await expect(page.getByRole('heading', { name: /results/i })).toBeVisible();
  await page.getByRole('link', { name: 'Give optional preparation feedback' }).click();
  await expect(page).toHaveURL(/checkin#after-title/);
  const form = page.locator('[data-study] form');
  await expect(form.locator('select')).toHaveCount(survey.questions.length);
  await expect(form.locator('textarea, input[type="text"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Back to AKT practice and rehearsal' })).toHaveAttribute('href', '/akt');
  expect(writes).toEqual([]);
});

import { test, expect } from '@playwright/test';

test('Shadow Sitting shows personal results before the score POST settles', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T00:00:00Z'));
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/e', async route => {
    await held;
    await route.abort();
  });
  await page.goto('/shadow');
  await expect(page.locator('.question .stem')).toBeVisible();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:shadow')).ids[0]);
  const first = items.find(it => it.id === id);
  expect(first).toBeDefined();
  await page.keyboard.press(first.answer[0]);
  await page.locator('.palette button').last().click();
  await page.getByRole('button', { name: 'Review and submit' }).click();
  const posted = page.waitForRequest('**/api/e');
  await page.getByRole('button', { name: 'Submit now' }).click();
  const review = page.locator('details.card');
  try {
    expect((await posted).postDataJSON()).toEqual({ kind: 'shadow', sitting: 'akt-2027.1', pct: 2 });
    await expect(page.getByText('Submitting score…')).toBeVisible();
    await expect(page.getByText('2%', { exact: true })).toBeVisible();
    await expect(page.getByText('Sitting band: <50%')).toBeVisible();
    await expect(page.locator('.bar-row').first()).toContainText('0/');
    await expect(review).toHaveCount(50);
    await review.first().locator('summary').first().click();
    await expect(review.first()).toContainText(first.explanation);
  } finally {
    release();
  }
  await expect(page.getByText(/Could not submit your score/)).toBeVisible();
  await expect(review.first()).toContainText(first.explanation);
  await expect(page.getByText('2%', { exact: true })).toBeVisible();
});

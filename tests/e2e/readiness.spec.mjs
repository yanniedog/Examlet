import { test, expect } from '@playwright/test';

test('readiness explains repeated attempts and links to three actionable gaps', async ({ page }) => {
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  const { shadow } = await (await page.request.get('/data/site.json')).json();
  await page.clock.setFixedTime(new Date(Date.parse(shadow.closes) - 60000));
  const weak = items.find(item => !shadow.reserved_ids.includes(item.id));
  await page.goto('/akt');
  await page.evaluate(history => localStorage.setItem('examlet:v1:akt-history', JSON.stringify(history)), {
    [weak.id]: { seen: 15, right: 3 },
    [shadow.reserved_ids[0]]: { seen: 100, right: 100 },
  });
  await page.goto('/practice?mode=tutor&n=1');
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Finish' }).click();
  const card = page.locator('[data-readiness]');
  await expect(card).toContainText('Readiness band');
  await expect(card.locator('.stat')).toHaveText('0-39');
  await expect(card).toContainText('16 answers');
  await expect(card).toContainText('first attempts');
  await expect(card.locator('a')).toHaveCount(3);
  const link = card.locator('a').first();
  await expect(link).toHaveText(weak.unit);
  await expect(link).toHaveAttribute('href', '/practice?mode=tutor&unit=' + encodeURIComponent(weak.unit_id));
  await link.click();
  await expect(page.locator('.stem')).toBeVisible();
  const ids = await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:tutor')).ids);
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) expect(items.find(item => item.id === id).unit_id).toBe(weak.unit_id);
});

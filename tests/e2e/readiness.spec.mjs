import { test, expect } from '@playwright/test';

test('readiness explains repeated attempts and links to three actionable gaps', async ({ page }) => {
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  await page.goto('/akt');
  await page.evaluate(id => localStorage.setItem('examlet:v1:akt-history',
    JSON.stringify({ [id]: { seen: 15, right: 3 } })), items[0].id);
  await page.goto('/practice?mode=tutor&n=1');
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Finish' }).click();
  const card = page.locator('[data-readiness]');
  await expect(card).toContainText('Readiness band');
  await expect(card).toContainText('16 answers');
  await expect(card).toContainText('first attempts');
  await expect(card.locator('a')).toHaveCount(3);
  await card.locator('a').first().click();
  await expect(page.locator('.stem')).toBeVisible();
});

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('English reading works without registration and retries just the misses', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  await page.getByRole('link', { name: 'IELTS Reading', exact: true }).click();
  const drill = page.locator('[data-drill]');
  for (const response of ['False', 'False', 'Not Given', 'Not Given', 'False', 'False', 'False', 'Not Given', 'True', 'True']) {
    await drill.getByRole('button', { name: response, exact: true }).click();
    await expect(drill.getByRole('link')).toHaveAttribute('href', /ielts\.org/);
    await drill.getByRole('button', { name: /Next question|See results/ }).click();
  }
  await expect(drill).toContainText('9 of 10 correct');
  await drill.getByText('Retry missed questions').click();
  await expect(drill).toContainText('Question 1 of 1');
  await drill.getByText('True', { exact: true }).click();
  await drill.getByText('See results').click();
  await expect(drill).toContainText('1 of 1 correct');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(baseURL).origin });
  await drill.getByText('Copy practice link').click();
  await expect(drill).toContainText('Practice link copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test('subject directory opens each exercise on narrow screens with accessible choices', async ({ page }) => {
  test.slow(); // One full navigation and accessibility scan per subject.
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/subjects');
  const routes = await page.locator('main article a').evaluateAll(links => links.map(a => a.href));
  expect(routes.length).toBeGreaterThan(0);
  for (const url of routes) {
    await page.goto(url);
    const card = page.locator('[data-drill] article');
    await expect(card).toHaveCount(1);
    await card.getByRole('button').first().click();
    await expect(card.locator('h3')).toBeFocused();
    await expect(card.getByRole('link')).toHaveAttribute('href', /^https:/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const result = await new AxeBuilder({ page }).include('[data-drill]').analyze();
    expect(result.violations.filter(v => ['serious', 'critical'].includes(v.impact))).toEqual([]);
  }
});

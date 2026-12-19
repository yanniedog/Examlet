import { test, expect } from '@playwright/test';

test('without Web Locks the claim survives concurrent attempts and lost local markers', async ({ page, context }) => {
  const other = await context.newPage();
  const tabs = [page, other];
  for (const tab of tabs) {
    await tab.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
    await tab.clock.setFixedTime(new Date('2027-01-05T00:00:00Z'));
    await tab.goto('/shadow');
    if (tab === other) await tab.getByRole('button', { name: 'Resume' }).click();
    await tab.locator('.palette button').last().click();
    await tab.getByRole('button', { name: 'Review and submit' }).click();
  }
  let posts = 0;
  await context.route('**/api/e', route => {
    if (route.request().postDataJSON().kind === 'shadow') posts++;
    return route.fulfill({ json: { ok: true } });
  });
  await Promise.all(tabs.map(tab => tab.getByRole('button', { name: 'Submit now' }).click()));
  for (const tab of tabs) await expect(tab.getByText(/Score submitted anonymously|A submission was started/)).toBeVisible();
  expect(posts).toBe(1);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('.palette button').last().click();
  await page.getByRole('button', { name: 'Review and submit' }).click();
  await page.getByRole('button', { name: 'Submit now' }).click();
  await expect(page.getByText('Score submitted anonymously.')).toBeVisible();
  expect(posts).toBe(1);
});

import { test, expect } from '@playwright/test';

test('concurrent tabs share a single successful Shadow submission', async ({ page, context }) => {
  const second = await context.newPage();
  const tabs = [page, second];
  let requests = 0;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await context.route('**/api/e', async route => {
    if (route.request().postDataJSON().kind !== 'shadow') return route.continue();
    requests++;
    await pending;
    await route.fulfill({ json: { ok: true } });
  });
  for (const tab of tabs) {
    await tab.clock.setFixedTime(new Date('2027-01-05T00:00:00Z'));
    await tab.goto('/shadow');
    if (tab === second) await tab.getByRole('button', { name: 'Resume' }).click();
    await tab.locator('.palette button').last().click();
    await tab.getByRole('button', { name: 'Review and submit' }).click();
  }
  try {
    await Promise.all(tabs.map(tab => tab.getByRole('button', { name: 'Submit now' }).click()));
    for (const tab of tabs) await expect(tab.getByText('Submitting score…')).toBeVisible();
    await expect.poll(() => requests).toBe(1);
  } finally {
    release();
  }
  for (const tab of tabs) await expect(tab.getByText('Score submitted anonymously.')).toBeVisible();
  expect(requests).toBe(1);
});

test('stats consumers use the suppressed cohort cache namespace', async ({ page }) => {
  const request = page.waitForRequest('**/api/stats?policy=2');
  await page.goto('/founding');
  expect((await request).method()).toBe('GET');
});

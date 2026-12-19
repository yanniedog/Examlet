import { test, expect } from '@playwright/test';

for (const colorScheme of ['light', 'dark']) {
  test(`Examlet keeps the rabbit visible and restores the name above 320px in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    const home = page.getByRole('link', { name: 'Examlet home' });
    const rabbit = home.locator('svg > g').first();
    const name = home.locator('svg > g').last();

    await expect(name).toBeHidden();
    await expect(rabbit).toBeVisible();
    await expect(rabbit).toBeInViewport({ ratio: 1 });

    await page.setViewportSize({ width: 375, height: 667 });
    await expect(name).toBeVisible();
    await expect(name).toBeInViewport({ ratio: 1 });
    await expect(rabbit).toBeInViewport({ ratio: 1 });
  });
}

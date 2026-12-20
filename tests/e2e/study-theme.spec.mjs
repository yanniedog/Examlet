import { test, expect } from '@playwright/test';

for (const colorScheme of ['light', 'dark']) {
  test(`the free set stays untimed and starts in view in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/?timing=exam&unit=unknown&n=1');
    await expect(page.locator('.question .stem')).toBeInViewport();
    await expect(page.locator('.app-bar')).toContainText('Question 1 of 5');
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.locator('.timer, [data-timer]')).toHaveCount(0);
    await expect(page.locator('.site-header')).toHaveCSS('background-color', 'rgb(73, 35, 17)');
    await page.locator('.option').first().click();
    await expect(page.locator('.explain')).toBeVisible();
    await expect(page.locator('.toolbar .btn:not(.btn-ghost)')).toHaveCSS('background-color', 'rgb(255, 120, 31)');
  });
}

test('KFP is directly reachable and marked current in both menus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await page.locator('.menu summary').click();
  await page.locator('.menu-panel a[href="/kfp"]').click();
  await page.locator('.menu summary').click();
  await expect(page.locator('.menu-panel [aria-current="page"]')).toHaveText('KFP');
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.nav [aria-current="page"]')).toHaveText('KFP');
});

import { test, expect } from '@playwright/test';

// Exercise Chromium's own storage denial without replacing the browser API.
test.use({ launchOptions: { args: ['--disable-local-storage'] } });

for (const mode of ['tutor', 'exam']) {
  test(`AKT ${mode}: unsaved progress is visible and the review still works`, async ({ page }) => {
    await page.goto(`/practice?mode=${mode}&n=1`);
    const stem = await page.locator('.question .stem').innerText();
    await expect(page.getByText(/This session could not be saved/)).toBeVisible();
    await page.keyboard.press('A');
    if (mode === 'exam') {
      await page.getByRole('button', { name: 'Review and submit' }).click();
      await page.getByRole('button', { name: 'Submit now' }).click();
    } else {
      await expect(page.getByText(/Some answers were not saved/)).toBeVisible();
      await page.getByRole('button', { name: 'Finish' }).click();
    }
    await expect(page.getByText(/Some answers were not saved/)).toBeVisible();
    await expect(page.locator('[data-save-notice]')).toContainText('Review them in this tab before leaving.');
    await expect(page.locator('[data-readiness]')).toContainText('saved answers');
    await page.locator('details.card > summary').click();
    const review = page.locator('details.card');
    await expect(review).toHaveJSProperty('open', true);
    await expect(review).toContainText(stem);
    await expect(review.getByText(stem, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Practise weak areas' })).toBeVisible();
  });
}

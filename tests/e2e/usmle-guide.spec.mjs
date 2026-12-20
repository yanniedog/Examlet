
import { test, expect } from '@playwright/test';

test('USMLE can be selected from home without replacing the Australian sessions', async ({ page }) => {
  await page.goto('/');
  const sessions = page.getByRole('navigation', { name: 'Choose a session' });
  await expect(sessions.getByRole('link', { name: /AKT practice/ })).toHaveAttribute('href', '/akt');
  await expect(sessions.getByRole('link', { name: /KFP cases/ })).toHaveAttribute('href', '/kfp');
  await expect(sessions.getByRole('link', { name: /StAMPS rehearsal/ })).toHaveAttribute('href', '/stamps');
  await sessions.getByRole('link', { name: /USMLE/ }).click();

  await expect(page).toHaveURL(/\/usmle$/);
  await expect(page.getByRole('heading', { name: 'USMLE study guide', exact: true })).toBeVisible();
  const steps = page.getByRole('navigation', { name: 'Choose your Step' });
  for (const [name, id] of [['Step 1', 'step-1'], ['Step 2 CK', 'step-2-ck'], ['Step 3', 'step-3']]) {
    await steps.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('#' + id + '$'));
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: name + ' sample questions and format', exact: true })).toHaveAttribute('href', /^https:\/\/www\.usmle\.org\/exam-resources\//);
    await expect(page.getByRole('link', { name: 'Official ' + name + ' content outline', exact: true }))
      .toHaveAttribute('href', 'https://www.usmle.org/step-exams/' + id + '/' + id + '-exam-content');
  }
  await expect(page.getByRole('link', { name: 'USMLE sample questions and tutorials' })).toHaveAttribute('href', 'https://www.usmle.org/exam-resources');
  await expect(page.getByText('The outlines describe exam scope.', { exact: false })).toBeVisible();
});

test('USMLE mobile menu links to a usable guide', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('Open menu', { exact: true }).click();
  await page.getByRole('navigation', { name: 'Mobile', exact: true }).getByRole('link', { name: 'USMLE', exact: true }).click();
  await expect(page).toHaveURL(/\/usmle$/);
  await expect(page.getByRole('heading', { name: 'USMLE study guide', exact: true })).toBeVisible();
  expect(await page.locator('body').evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(390);
});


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
  const cases = [
    ['Step 1', 'step-1', 'https://www.usmle.org/exam-resources/step-1-materials/step-1-test-question-formats'],
    ['Step 2 CK', 'step-2-ck', 'https://www.usmle.org/exam-resources/step-2-ck-materials/step-2-ck-sample-test-questions'],
    ['Step 3', 'step-3', 'https://www.usmle.org/exam-resources/step-3-materials/step-3-formats-questions'],
  ];
  for (const [name, id, samples] of cases) {
    await steps.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('#' + id + '$'));
    const target = page.locator('section:target');
    await expect(target).toHaveAttribute('id', id);
    await expect(target.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(target.getByRole('link', { name: name + ' sample questions and format', exact: true })).toHaveAttribute('href', samples);
    await expect(target.getByRole('link', { name: 'Official ' + name + ' content outline', exact: true }))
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

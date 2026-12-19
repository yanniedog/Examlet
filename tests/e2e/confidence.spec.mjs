import { test, expect } from '@playwright/test';

test('a correct guess earns the mark and comes back tomorrow', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-04T01:00:00Z'));
  await page.goto('/practice?mode=tutor&n=1');
  await page.getByRole('button', { name: 'Guess', exact: true }).click();
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:tutor')).ids[0]);
  await page.keyboard.press(items.find(i => i.id === id).answer[0]);
  await expect(page.locator('.option-note').first()).toBeVisible();
  const record = await page.evaluate(i => JSON.parse(localStorage.getItem('examlet:v1:akt-history'))[i], id);
  expect(record).toMatchObject({ right: 1, seen: 1, box: 0, confidentMiss: false });
  expect(record.due).toBe(Math.floor(record.last / 86400000) + 1);
  await page.getByRole('button', { name: 'Finish' }).click();
  const rest = page.getByRole('checkbox', { name: 'Take tomorrow off practice' });
  await expect(rest).not.toBeChecked();
  await rest.check();
  await expect(page.getByText(/Tomorrow .*rest day/)).toBeVisible();
});

test('a confident partial KFP answer returns in the final review', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-15T01:00:00Z'));
  await page.goto('/kfp');
  await expect(page.getByText('Check your booking, time and venue.')).toBeVisible();
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await page.getByRole('button', { name: 'Sure', exact: true }).click();
  const stem = await page.locator('.stem').innerText();
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.locator('[data-explain]')).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('examlet:v1:session:kfp'));
  await page.reload();
  await page.getByRole('button', { name: 'Review confident misses' }).click();
  await expect(page.locator('.stem')).toHaveText(stem);
});

test('AKT checklist survives hub refresh and reload', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-14T01:00:00Z'));
  await page.goto('/akt');
  const box = page.getByRole('checkbox', { name: /Pack the required ID/ });
  await box.check();
  const original = await box.elementHandle();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  expect(await original.evaluate(node => node.isConnected)).toBe(false);
  await expect(box).toBeChecked();
  await page.reload();
  await expect(box).toBeChecked();
});

test('KFP can start without sitting metadata', async ({ page }) => {
  await page.route('**/data/site.json', route => route.abort());
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await expect(page.locator('.stem')).toBeVisible();
});

test('finishing while a history write waits keeps results visible', async ({ page }) => {
  await page.goto('/practice?mode=tutor&n=1');
  await page.evaluate(() => new Promise(ready => {
    navigator.locks.request('examlet:history', () => new Promise(resolve => {
      window.releaseHistory = resolve;
      ready();
    }));
  }));
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.locator('[data-readiness]')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:tutor')).finished)).toBe(true);
  await page.evaluate(() => window.releaseHistory());
  await expect(page.locator('[data-readiness]')).toContainText('1 first attempt');
});

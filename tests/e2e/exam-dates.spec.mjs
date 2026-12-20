import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test.use({ timezoneId: 'America/Los_Angeles' });

test('AKT hub exposes sourced exam calendar with date precision preserved', async ({ page }) => {
  await page.goto('/akt');
  await page.getByRole('link', { name: 'Official exam dates and resources' }).click();
  await expect(page.getByRole('heading', { name: 'Exam dates and resources' })).toBeVisible();
  const akt = page.locator('[data-id="racgp-akt-2027-1"]');
  await expect(akt.locator('time[datetime="2027-01-15"]')).toHaveText('15 Jan 2027');
  await expect(akt.locator('time[datetime="2026-10-01T23:59:00+10:00"]')).toHaveText(/11:59 pm AEST/);
  await expect(page.locator('#racgp time[datetime="2027-06"]')).toHaveText('June 2027');
  await expect(page.locator('#usmle')).toContainText('Prometric');
  await expect(page.locator('#usmle time[datetime="2029-01"]')).toHaveText('January 2029');
  await expect(page.getByRole('link', { name: '2026.2 AKT public exam report' })).toHaveAttribute('href', /^https:\/\/www\.racgp\.org\.au\//);
});

test('calendar download preserves Australian dates for overseas visitors', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 750 });
  await page.goto('/exam-dates');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Australian exam dates/ }).click();
  const file = await downloading;
  const data = await readFile(await file.path(), 'utf8');
  expect(file.suggestedFilename()).toBe('examlet-australian-exam-dates.ics');
  expect(data.match(/BEGIN:VEVENT/g)).toHaveLength(14);
  expect(data).toMatch(/UID:racgp-akt-2027-1@examlet\.com\r\nDTSTAMP:[^\r]+\r\nDTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270116\r\n/);
  expect(data).toMatch(/UID:acrrm-cgt-stamps-2027-a@examlet\.com\r\nDTSTAMP:[^\r]+\r\nDTSTART;VALUE=DATE:20270619\r\nDTEND;VALUE=DATE:20270621\r\nSUMMARY:[^\r]+\r\nSTATUS:TENTATIVE\r\n/);
  expect(data).not.toMatch(/UID:.*(?:cce|usmle)/i);
  expect(data.split('\r\n').every(line => Buffer.byteLength(line) <= 75)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

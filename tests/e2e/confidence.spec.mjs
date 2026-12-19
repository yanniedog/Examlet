import { test, expect } from '@playwright/test';

test('a correct guess earns the mark and comes back tomorrow', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-04T01:00:00Z'));
  await page.goto('/practice?mode=tutor&n=1');
  await page.getByRole('button', { name: 'Mark as a guess', exact: true }).click();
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

test('an unrated exam attempt preserves a confident tutor miss', async ({ page }) => {
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  await page.goto('/practice?mode=tutor&n=1');
  const stem = await page.locator('.question .stem').textContent();
  const item = items.find(i => i.stem === stem);
  const sure = page.getByRole('button', { name: 'Mark as sure', exact: true });
  const unsure = page.getByRole('button', { name: 'Mark as unsure', exact: true });
  await unsure.click();
  await expect(unsure).toHaveAttribute('aria-pressed', 'true');
  await sure.click();
  await expect(unsure).toHaveAttribute('aria-pressed', 'false');
  await expect(sure).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press(item.options.find(o => o.key !== item.answer[0]).key);
  await page.getByRole('button', { name: 'Finish' }).click();
  const history = () => page.evaluate(id => JSON.parse(localStorage.getItem('examlet:v1:akt-history'))[id], item.id);
  await expect.poll(history).toMatchObject({ seen: 1, confidentMiss: true });

  const n = items.filter(i => i.unit_id === item.unit_id).length;
  await page.goto(`/practice?mode=exam&unit=${encodeURIComponent(item.unit_id)}&n=${n}`);
  await page.locator('.question .stem').waitFor();
  const buttons = page.locator('.palette button');
  const ids = await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:exam')).ids);
  expect(ids).toContain(item.id);
  await buttons.nth(ids.indexOf(item.id)).click();
  await expect(page.locator('.question .stem')).toHaveText(stem);
  await page.keyboard.press(item.answer[0]);
  await buttons.last().click();
  await page.getByRole('button', { name: 'Review and submit' }).click();
  await page.getByRole('button', { name: 'Submit now' }).click();
  await expect.poll(history).toMatchObject({ seen: 2, right: 1, confidentMiss: true });
});

test('a confident partial KFP answer returns in the final review', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-15T01:00:00Z'));
  await page.goto('/kfp');
  await expect(page.getByText('Check your booking, time and venue.')).toBeVisible();
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await page.getByRole('button', { name: 'Mark as sure', exact: true }).click();
  const stem = await page.locator('.stem').innerText();
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.locator('[data-explain]')).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('examlet:v1:session:kfp'));
  await page.reload();
  await page.getByRole('button', { name: 'Review confident misses' }).click();
  await expect(page.locator('.stem')).toHaveText(stem);
});

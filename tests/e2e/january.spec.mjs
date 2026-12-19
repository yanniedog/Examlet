import { test, expect } from '@playwright/test';

test('January uses only the configured questions and releases them after close', async ({ page }) => {
  const { shadow } = await (await page.request.get('/data/site.json')).json();
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  const held = new Set(shadow.reserved_ids);
  expect(held.size).toBe(50);
  const session = async (path, mode) => {
    await page.goto(path);
    await expect(page.locator('.stem')).toBeVisible();
    return page.evaluate(key => JSON.parse(localStorage.getItem('examlet:v1:session:' + key)).ids, mode);
  };
  await page.clock.setFixedTime(new Date(Date.parse(shadow.opens) - 1));
  const before = await session('/practice?mode=exam&n=' + items.length, 'exam');
  expect(before.sort()).toEqual(items.filter(i => !held.has(i.id)).map(i => i.id).sort());
  await page.clock.setFixedTime(new Date(shadow.opens));
  expect((await session('/shadow', 'shadow')).sort()).toEqual([...held].sort());
  const preview = await session('/shadow?preview', 'shadow-preview:' + shadow.id);
  expect(preview.some(id => held.has(id))).toBe(false);
  await page.clock.setFixedTime(new Date(Date.parse(shadow.closes) + 1));
  const after = await session('/practice?mode=check&n=' + items.length, 'check');
  expect(after.sort()).toEqual(items.map(i => i.id).sort());
});

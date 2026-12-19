import { test, expect } from '@playwright/test';

test('reserved AKT items are separate from previews and practice until after close', async ({ page }) => {
  const site = await (await page.request.get('/data/site.json')).json();
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  // Exercise full release with a large bank even on branches with fewer live items.
  const bank = await (await page.request.get('/data/akt-items.json')).json();
  while (items.length <= 150) items.push({ ...items[0], id: 'akt-extra-' + items.length });
  await page.route('**/data/akt-items.json*', r => r.fulfill({ json: { ...bank, items } }));
  const { units } = await (await page.request.get('/data/akt-units.json')).json();
  const ids = items.slice(0, 50).map(i => i.id);
  site.shadow.reserved_ids = ids;
  await page.route('**/data/site.json*', r => r.fulfill({ json: site }));
  await page.clock.setFixedTime(new Date(site.shadow.opens));
  const verifyCounts = async available => {
    await page.goto('/akt');
    await expect(page.locator('[data-practice-count]')).toHaveText(String(available.length));
    const cells = page.locator('[data-unit-count]');
    expect(await cells.count()).toBeGreaterThan(0);
    const labels = await cells.evaluateAll(nodes => nodes.map(node => node.dataset.unitCount));
    expect(labels.sort()).toEqual(units.map(unit => unit.id).sort());
    for (const cell of await cells.all()) {
      const unit = await cell.getAttribute('data-unit-count');
      await expect(cell).toHaveText(String(available.filter(i => i.unit_id === unit).length));
    }
  };
  await verifyCounts(items.filter(i => !ids.includes(i.id)));
  const read = mode => page.evaluate(m => JSON.parse(localStorage.getItem('examlet:v1:session:' + m)).ids, mode);
  if (items.length > 150) {
    await page.goto(`/practice?mode=exam&n=${items.length}`);
  } else {
  await page.goto('/practice?mode=exam&n=150');
  }
  await expect(page.locator('.stem')).toBeVisible();
  const practice = await read('exam');
  expect(practice).toHaveLength(items.length - ids.length);
  expect(practice.some(id => ids.includes(id))).toBe(false);
  await page.goto('/shadow?unit=invalid&timing=untimed');
  await expect(page.locator('.stem')).toBeVisible();
  const live = await read('shadow');
  expect([...live].sort()).toEqual([...ids].sort());
  await expect(page.getByRole('timer')).toBeVisible();
  await page.goto('/shadow?preview');
  await expect(page.locator('.stem')).toBeVisible();
  expect((await read('shadow-preview:' + site.shadow.id)).some(id => ids.includes(id))).toBe(false);
  expect(await read('shadow')).toEqual(live);
  await page.clock.setFixedTime(new Date(Date.parse(site.shadow.closes) + 1));
  if (items.length > 150) {
    await page.goto(`/practice?mode=check&n=${items.length}`);
  } else {
  await page.goto('/practice?mode=check&n=150');
  }
  await expect(page.locator('.stem')).toBeVisible();
  expect(await read('check')).toHaveLength(items.length);
  await verifyCounts(items);
});

test('practice counts refresh even if the account request stalls', async ({ page }) => {
  const site = await (await page.request.get('/data/site.json')).json();
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  site.shadow.reserved_ids = items.slice(0, 50).map(i => i.id);
  await page.route('**/data/site.json*', r => r.fulfill({ json: site }));
  let accountRequests = 0;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/api/auth/me', async r => {
    accountRequests++;
    await pending;
    await r.abort();
  });
  try {
    await page.clock.setFixedTime(new Date(site.shadow.opens));
    await page.goto('/akt');
    await expect.poll(() => accountRequests).toBeGreaterThan(0);
    await expect(page.locator('[data-akt-hub]')).toContainText(`${items.length - 50} not yet seen`);
    await expect(page.locator('[data-practice-count]')).toHaveText(String(items.length - 50));
    await page.clock.setFixedTime(new Date(Date.parse(site.shadow.closes) + 1));
    const previousRequests = accountRequests;
    await page.reload();
    await expect.poll(() => accountRequests).toBeGreaterThan(previousRequests);
    await expect(page.locator('[data-akt-hub]')).toContainText(`${items.length} not yet seen`);
    await expect(page.locator('[data-practice-count]')).toHaveText(String(items.length));
  } finally {
    release();
  }
});

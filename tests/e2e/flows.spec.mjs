import { test, expect } from '@playwright/test';

test('landing page: answer five questions by keyboard, no account', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 5; i += 1) {
    await expect(page.locator('.question .stem')).toBeVisible();
    await page.keyboard.press('A');
    await expect(page.locator('.explain')).toBeVisible();
    if (i < 4) await page.keyboard.press('ArrowRight');
  }
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { name: /results/i })).toBeVisible();
});

test('founding sign-up reaches the API and updates the counter', async ({ page }) => {
  await page.goto('/founding');
  const email = `e2e-${Date.now()}@example.com`;
  await page.locator('#f-email').fill(email);
  await page.locator('select[name="exam_id"]').selectOption({ index: 1 });
  await page.locator('input[name="adult"]').check();
  await page.getByRole('button', { name: /join/i }).click();
  await expect(page.locator('[data-status]')).toContainText('You are in');
  const stats = await (await page.request.get('/api/stats')).json();
  expect(stats.rows.find((r) => r.metric === 'founding').n).toBeGreaterThan(0);
});

test('founding form rejects a bad email without a request', async ({ page }) => {
  let posted = false;
  page.on('request', (r) => { if (r.url().endsWith('/api/e')) posted = true; });
  await page.goto('/founding');
  await page.locator('#f-email').fill('not-an-email');
  await page.locator('input[name="adult"]').check();
  await page.getByRole('button', { name: /join/i }).click();
  expect(posted).toBe(false);
});

test('pricing intent buttons count a click and charge nothing', async ({ page }) => {
  await page.goto('/pricing');
  const [req] = await Promise.all([page.waitForRequest('**/api/e'), page.getByRole('button', { name: /AKT/ }).first().click()]);
  expect(JSON.parse(req.postData())).toMatchObject({ kind: 'intent', intent: 'preorder-akt' });
  await expect(page.locator('[data-intent-status]')).toContainText('Nothing is charged');
});

test('report an error from an explanation', async ({ page }) => {
  await page.goto('/practice?mode=tutor');
  await expect(page.locator('.question .stem')).toBeVisible();
  await page.keyboard.press('B');
  await page.getByRole('button', { name: 'Report an error' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Details (optional, up to 280 characters)').fill('The explanation says 5 mg but the option says 10 mg.');
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(dialog.getByRole('status')).toContainText('Report received');
});

test('API errors are JSON with a code and message', async ({ request }) => {
  const r = await request.post('/api/e', { data: { kind: 'nope' } });
  expect(r.status()).toBe(400);
  const body = await r.json();
  expect(body.error.code).toBe('invalid');
  expect(body.error.message.length).toBeGreaterThan(0);
});

test('daily plan with nothing due shows a finished state, not an error', async ({ page }) => {
  await page.goto('/akt');
  const items = (await (await page.request.get('/data/akt-items.json')).json()).items;
  await page.evaluate((ids) => {
    const h = Object.fromEntries(ids.map((id) => [id, { box: 3, due: '2999-01-01', seen: 1, right: 1 }]));
    localStorage.setItem('examlet:v1:akt-history', JSON.stringify(h));
  }, items.map((i) => i.id));
  await page.reload();
  await expect(page.getByText('All caught up for today.')).toBeVisible();
  await page.goto('/practice?mode=daily&n=20');
  await expect(page.getByRole('heading', { name: "You're up to date" })).toBeVisible();
});

test('PMF question accepts one answer only', async ({ page }) => {
  await page.goto('/akt');
  await page.evaluate(() => {
    localStorage.setItem('examlet:v1:sessions-completed', '3');
    localStorage.setItem('examlet:v1:first-use', String(Date.now() - 30 * 86400000));
  });
  const posts = [];
  page.on('request', (r) => { if (r.url().endsWith('/api/e')) posts.push(JSON.parse(r.postData())); });
  await page.goto('/practice?mode=tutor&n=1');
  await expect(page.locator('.question .stem')).toBeVisible();
  await page.keyboard.press('A');
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Very disappointed' }).click();
  await expect(page.getByRole('button', { name: 'Not disappointed' })).toHaveCount(0);
  await expect.poll(() => posts.filter((p) => p.kind === 'pmf').length).toBe(1);
});

test('Shadow Sitting result stays readable after submissions close', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-12T00:00:00Z'));
  await page.goto('/shadow');
  await page.evaluate(() => {
    localStorage.setItem('examlet:v1:shadow-result:akt-2027.1', JSON.stringify({ pct: 72, at: '2027-01-05T00:00:00Z' }));
    localStorage.setItem('examlet:v1:shadow-submitted', JSON.stringify('akt-2027.1'));
  });
  await page.goto('/practice?mode=shadow');
  await expect(page.getByRole('heading', { name: 'Your Shadow Sitting result' })).toBeVisible();
  await expect(page.getByText('72%')).toBeVisible();
});

test('StAMPS solo flow: read, answer, model answer and report an error', async ({ page }) => {
  await page.goto('/stamps');
  await page.getByRole('link', { name: 'Solo' }).first().click();
  await page.getByRole('button', { name: 'Start answering' }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Finish and score' }).click();
  await expect(page.getByRole('heading', { name: 'Model answer points' })).toBeVisible();
  await page.getByRole('button', { name: 'Report an error' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Details (optional, up to 280 characters)').fill('Check wording on question 1.');
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(dialog.getByRole('status')).toContainText('Report received');
});

test('stale saved session with removed item ID clears cleanly and starts fresh', async ({ page }) => {
  await page.goto('/akt');
  await page.evaluate(() => {
    localStorage.setItem('examlet:v1:session:tutor', JSON.stringify({
      ids: ['akt-0008'], i: 0, answers: {}, flags: {}, revealed: {}, limit: 0, elapsed: 0, started: Date.now(), finished: false,
    }));
  });
  await page.goto('/practice?mode=tutor');
  await expect(page.locator('.question .stem')).toBeVisible();
});

test('daily plan excludes retired item IDs from akt-history counts', async ({ page }) => {
  await page.goto('/akt');
  const items = (await (await page.request.get('/data/akt-items.json')).json()).items;
  await page.evaluate((ids) => {
    const h = Object.fromEntries(ids.slice(0, -1).map((id) => [id, { box: 3, due: '2999-01-01', seen: 1, right: 1 }]));
    h['akt-0008'] = { box: 1, due: 0, seen: 1, right: 0 };
    h['akt-0073'] = { box: 1, due: 0, seen: 1, right: 0 };
    localStorage.setItem('examlet:v1:akt-history', JSON.stringify(h));
  }, items.map((i) => i.id));
  await page.reload();
  await expect(page.getByText('1 questions')).toBeVisible();
  await expect(page.getByText('0 due for review, 1 not yet seen')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start today' })).toBeVisible();
});

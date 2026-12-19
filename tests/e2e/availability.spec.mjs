import { test, expect } from '@playwright/test';

test('open practice hub sees release and restored history while sign-in stalls', async ({ page }) => {
  const { shadow } = await (await page.request.get('/data/site.json')).json();
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  let release;
  let intercepted = false;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/api/auth/me', async route => {
    intercepted = true;
    await pending;
    await route.abort();
  });
  try {
    const close = Date.parse(shadow.closes);
    await page.clock.install({ time: new Date(close - 60000) });
    await page.clock.pauseAt(new Date(close - 10000));
    await page.goto('/akt');
    await expect.poll(() => intercepted).toBe(true);
    await expect(page.locator('[data-practice-count]')).toHaveText(String(items.length - 50));
    // The static page already contains the pre-release count. Wait for the live hub.
    await expect(page.locator('[data-akt-hub]')).toContainText('not yet seen');
    await page.clock.runFor(10001);
    await expect(page.locator('[data-practice-count]')).toHaveText(String(items.length));
    await page.evaluate(id => {
      localStorage.setItem('examlet:v1:akt-history', JSON.stringify({ [id]: { seen: 1, right: 1 } }));
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    }, items[0].id);
    await expect(page.locator('[data-akt-hub]')).toContainText(`${items.length - 1} not yet seen`);
  } finally {
    release();
  }
});

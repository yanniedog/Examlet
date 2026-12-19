import { test, expect } from '@playwright/test';

for (const [width, height] of [[375, 667], [1280, 800]]) {
  test(`home opens on a question within the copy budget at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route('**/api/auth/me', route => route.fulfill({ json: { ok: true, enabled: true, user: null } }));
    await page.goto('/');
    await expect(page.locator('.question .stem')).toBeInViewport();
    await expect(page.locator('.nav .auth-link')).toHaveText('Sign in');
    await expect(page.locator('h2').first()).toHaveId('q-title');
    await expect(page.locator('#try a[href="/shadow"], #try a[href="/founding"]')).toHaveCount(2);
    const counts = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const all = [], fold = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.parentElement.checkVisibility({ contentVisibilityAuto: true })) continue;
        if (node.parentElement.closest('.sr-only, .stem, .lead, .options')) continue;
        for (const match of node.data.matchAll(/\S+/g)) {
          if (!/[\p{L}\d]/u.test(match[0])) continue;
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const rect = range.getBoundingClientRect();
          if (!rect.width || rect.bottom <= 0 || rect.right <= 0) continue;
          all.push(match[0]);
          if (rect.top < innerHeight) fold.push(match[0]);
        }
      }
      return { all, fold };
    });
    expect(counts.fold.length, counts.fold.join(' ')).toBeLessThanOrEqual(20);
    expect(counts.all.length, counts.all.join(' ')).toBeLessThanOrEqual(60);
  });
}

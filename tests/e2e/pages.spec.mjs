import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

const standards = JSON.parse(readFileSync(new URL('../standards.json', import.meta.url), 'utf8'));
const HEIGHT = { 320: 568, 375: 667, 768: 1024, 1280: 800 };

async function open(page, path) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto(path, { waitUntil: 'networkidle' });
  return { res, errors };
}

for (const path of standards.pages) {
  test.describe(`page ${path}`, () => {
    test('loads with security headers and no console errors', async ({ page }) => {
      const { res, errors } = await open(page, path);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
      expect(errors).toEqual([]);
    });

    for (const width of standards.layout.no_overflow_widths) {
      test(`no horizontal overflow at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: HEIGHT[width] });
        await open(page, path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(1);
      });
    }

    for (const width of standards.a11y.viewports) {
      for (const scheme of standards.a11y.themes) {
        test(`axe ${scheme} ${width}px`, async ({ page }) => {
          await page.emulateMedia({ colorScheme: scheme });
          await page.setViewportSize({ width, height: HEIGHT[width] });
          await open(page, path);
          const r = await new AxeBuilder({ page }).withTags(standards.a11y.axe_tags).analyze();
          expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
        });
      }
    }

    test('tap targets on mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await open(page, path);
      const small = await page.evaluate((min) => [...document.querySelectorAll('button, .btn, input:not([type=checkbox]):not([type=radio]), select, summary, .nav a')]
        .filter((n) => n.offsetParent !== null)
        .map((n) => ({ n, r: n.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height < min)
        .map(({ n, r }) => `${n.tagName}.${n.className} "${(n.textContent || '').trim().slice(0, 30)}" ${Math.round(r.height)}px`), standards.layout.tap_target_min_px);
      expect(small).toEqual([]);
    });
  });
}

test('unknown paths return the 404 page with status 404', async ({ page }) => {
  const res = await page.goto('/no-such-page');
  expect(res.status()).toBe(404);
  await expect(page.locator('h1')).toBeVisible();
});

test('every internal link resolves', async ({ page, request }) => {
  const seen = new Set();
  for (const path of standards.pages) {
    await page.goto(path);
    for (const href of await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href')))) seen.add(href.split('#')[0]);
  }
  for (const href of seen) {
    const r = await request.get(href, { maxRedirects: 0 });
    expect(r.status(), href).toBe(200);
  }
});

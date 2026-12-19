import { test, expect } from '@playwright/test';

const href = 'https://www.racgp.org.au/clinical-resources/clinical-guidelines/key-racgp-guidelines/view-all-racgp-guidelines/national-guide/chronic-kidney-disease';
const sources = [
  { title: 'Guideline', publisher: 'Publisher', version: 'v1', url: href },
  { title: 'Missing', publisher: 'Archive' },
  { title: 'Reserved', publisher: 'Archive', url: 'https://guidelines.example.org/topics/assessment' },
  { title: 'Unsafe', publisher: 'Archive', url: 'javascript:void(0)' },
  { title: 'Credentials', publisher: 'Archive', url: 'https://user@example.org/path' },
  { title: 'Homepage', publisher: 'Archive', url: 'https://example.org/' },
  { title: 'Malformed', publisher: 'Archive', url: 'https://' },
];

for (const [surface, file] of [['AKT', 'akt-items'], ['KFP', 'kfp-items'], ['StAMPS', 'stamps']]) {
  test(`${surface}: only deep HTTPS sources open from the collapsed About panel`, async ({ page, context }) => {
    await context.route(href, route => route.fulfill({ contentType: 'text/plain', body: 'Guideline' }));
    await page.route(`**/data/${file}.json*`, async route => {
      const bank = await (await route.fetch()).json();
      for (const entry of bank.items ?? bank.scenarios) entry.sources = sources;
      await route.fulfill({ json: bank });
    });
    if (surface === 'StAMPS') {
      await page.goto('/stamps?s=stamps-001&mode=solo');
      await page.getByRole('button', { name: 'Start answering' }).click();
      const next = page.getByRole('button', { name: 'Next question' });
      while (await next.isVisible()) await next.click();
      await page.getByRole('button', { name: 'Finish and score' }).click();
    } else {
      await page.goto(surface === 'AKT' ? '/' : '/kfp');
      if (surface === 'KFP') await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
      await page.locator('.option').first().click();
      if (surface === 'KFP') await page.getByRole('button', { name: 'Check answer' }).click();
    }
    const about = page.locator('details.about').filter({ hasText: 'About this' });
    const link = about.locator('a');
    await expect(link).toHaveCount(1);
    await expect(link).toBeHidden();
    await about.locator('summary').click();
    await expect(about).toContainText('Guideline (Publisher, v1); Missing (Archive)');
    await expect(link).toHaveText('Guideline');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
    await expect(link).toHaveAttribute('href', href);
    const opened = page.waitForEvent('popup');
    await link.click();
    const tab = await opened;
    await expect(tab).toHaveURL(href);
    await expect(tab.locator('body')).toHaveText('Guideline');
    expect(await tab.evaluate(() => window.opener === null)).toBe(true);
    await tab.close();
  });
}

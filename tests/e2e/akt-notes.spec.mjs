import { test, expect } from '@playwright/test';

for (const mode of ['tutor', 'exam']) {
  test(`AKT ${mode}: all five notes appear beside the right options only after reveal`, async ({ page }) => {
    // This fixture serves just one item, so it needs a matching site without reservations.
    const site = await (await page.request.get('/data/site.json')).json();
    delete site.shadow.reserved_ids;
    await page.route('**/data/site.json*', route => route.fulfill({ json: site }));
    const bank = await (await page.request.get('/data/akt-items.json')).json();
    const item = bank.items.find((it) => it.options.length === 5);
    const notes = item.options.map((o) => item.option_notes[o.key]);
    await page.route('**/data/akt-items.json*', route => route.fulfill({ json: { ...bank, items: [item] } }));
    await page.goto(`/practice?mode=${mode}&n=1`);
    await expect(page.locator('.stem')).toHaveText(item.stem);
    const inline = page.locator('.options > li > .option-note');
    await expect(inline).toHaveCount(0);
    await page.locator('.option').first().click();
    if (mode === 'tutor') {
      await expect(inline).toHaveText(notes);
      await expect(inline.first()).toBeVisible();
      for (const note of (await inline.all()).slice(1)) await expect(note).toBeVisible();
      await page.getByRole('button', { name: 'Finish' }).click();
    } else {
      await expect(inline).toHaveCount(0);
      await page.getByRole('button', { name: 'Review and submit' }).click();
      await expect(page.locator('.option-note')).toHaveCount(0);
      await page.getByRole('button', { name: 'Submit now' }).click();
    }
    const review = page.locator('details.card').filter({ hasText: item.stem });
    await review.locator(':scope > summary').click();
    const reviewed = review.locator('ul > li > .option-note');
    await expect(reviewed).toHaveText(notes);
    await expect(reviewed.last()).toBeVisible();
    for (const note of (await reviewed.all()).slice(0, -1)) await expect(note).toBeVisible();
  });
}

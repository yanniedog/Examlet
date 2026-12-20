import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { publisherHost } from '../../src/js/item.js';

async function expectSourceLink(scope, src) {
  const link = scope.locator('a').filter({ hasText: src.title }).first();
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', src.url);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
}

function hasDirectPath(src) {
  if (!URL.canParse(src.url)) return false;
  const url = new URL(src.url);
  return url.protocol === 'https:' && url.pathname !== '/' && !url.username && !url.password &&
    publisherHost(url.hostname);
}

async function expectSourceLinks(scope, sources) {
  const linked = sources.filter(hasDirectPath);
  await expect(scope.locator('a')).toHaveCount(linked.length);
  for (const src of linked) await expectSourceLink(scope, src);
}

test('publisher hosts exclude DNS infrastructure but allow the RACGP publisher', () => {
  expect(publisherHost('ipv4only.arpa')).toBe(false); // RFC 7050 discovery name
  expect(publisherHost('www.racgp.org.au')).toBe(true);
});

test('the local practice server is not a named publisher', async ({ page }) => {
  await page.goto('/data/site.json');
  const accepted = await page.evaluate(async () => {
    const { publisherHost } = await import('/js/item.js');
    return publisherHost(location.hostname);
  });
  expect(accepted).toBe(false);
});

test('citation labels and link privacy across all three published banks', async ({ page }) => {
  await page.goto('/data/site.json');
  const results = await page.evaluate(async () => {
    const { sourceList } = await import('/js/item.js');
    const rows = [];
    for (const path of ['/data/akt-items.json', '/data/kfp-items.json', '/data/stamps.json']) {
      const bank = await (await fetch(path)).json();
      for (const item of bank.items || bank.scenarios) {
        for (const src of item.sources) {
          const [node] = sourceList([src]);
          rows.push({ src, label: node.textContent ?? node, href: node.getAttribute?.('href') ?? null,
            target: node.target, rel: node.rel });
        }
      }
    }
    return rows;
  });
  expect(results.length).toBeGreaterThan(0);
  for (const { src, label, href, target, rel } of results) {
    expect(label).toBe(src.title + ' (' + src.publisher + (src.version ? ', ' + src.version : '') + ')');
    expect(href).toBe(hasDirectPath(src) ? src.url : null);
    if (href) {
      expect(target).toBe('_blank');
      expect(rel).toBe('noopener noreferrer');
    }
  }
});

async function expectOptionNotes(scope, it) {
  const rows = scope.locator('.option-notes li');
  await expect(rows).toHaveCount(it.options.length);
  for (const [i, o] of it.options.entries()) await expect(rows.nth(i)).toContainText(it.option_notes[o.key]);
}

async function revealAktNotes(scope, it) {
  const notes = scope.locator('details.about').filter({ hasText: 'Why each option' });
  await expect(notes).not.toHaveAttribute('open', '');
  await expect(notes.locator('.option-notes')).toBeHidden();
  await notes.locator('summary').click();
  await expectOptionNotes(notes, it);
  for (const [i, option] of it.options.entries()) {
    const row = notes.locator('.option-notes li').nth(i);
    await expect(row).toBeVisible();
    await expect(row.locator('strong')).toHaveText(`${option.key}. ${option.text}:`);
  }
}

for (const miss of [true, false]) {
  test(`Free AKT finish: ${miss ? 'review the first miss after a skip' : 'no review shortcut for a perfect score'}`, async ({ page }) => {
    const { items } = await (await page.request.get('/data/akt-items.json')).json();
    await page.goto('/');
    const practice = page.locator('[data-practice]');
    let target;
    for (let n = 1; n <= 5; n++) {
      const stem = await practice.locator('.question .stem').textContent();
      const item = items.find((i) => i.stem === stem);
      if (!miss || n !== 1) {
        const wrong = miss && (n === 2 || n === 4);
        const choice = item.options.find((o) => wrong ? o.key !== item.answer[0] : o.key === item.answer[0]);
        if (n === 2) target = { item, choice };
        await practice.locator('.option').filter({ has: page.locator('.key', { hasText: choice.key }) }).click();
      }
      await practice.getByRole('button', { name: n === 5 ? 'Finish' : 'Next', exact: true }).click();
    }
    const shortcut = page.getByRole('button', { name: /^Review question / });
    await expect(practice.getByRole('heading', { name: 'Review', exact: true })).toBeVisible();
    if (!miss) {
      await expect(practice.getByText('5 of 5 correct')).toBeVisible();
      await expect(shortcut).toHaveCount(0);
      return;
    }
    const { item, choice } = target;
    await expect(shortcut).toHaveText('Review question 2');
    const card = practice.locator('.card').filter({ has: shortcut });
    await expect(card).toContainText(item.topic);
    await expect(card).toContainText(item.option_notes[choice.key]);
    await shortcut.press('Enter');
    const opened = practice.locator('details.card[open]');
    await expect(opened.locator(':scope > summary')).toBeFocused();
    await expect(opened).toContainText(item.stem);
    await revealAktNotes(opened, item);
  });
}

test('AKT tutor: every option is explained and direct sources are linked', async ({ page }) => {
  const items = (await (await page.request.get('/data/akt-items.json')).json()).items;
  const byStem = Object.fromEntries(items.map((i) => [i.stem, i]));
  await page.goto('/practice?mode=tutor&n=1');
  await expect(page.locator('.question .stem')).toBeVisible();
  const stem = await page.locator('.question .stem').textContent();
  const it = byStem[stem];
  await expect(page.locator('.option-notes')).toHaveCount(0);
  await page.keyboard.press('A');
  const explain = page.locator('.explain');
  await revealAktNotes(explain, it);
  const about = explain.locator('details.about').filter({ hasText: 'About this question' });
  await about.locator('summary').click();
  await expectSourceLinks(about, it.sources);
  await page.getByRole('button', { name: 'Finish' }).click();
  await reviewAktNotes(page, it);
});

async function reviewAktNotes(page, it) {
  const review = page.locator('details.card').filter({ hasText: it.stem });
  await review.locator(':scope > summary').click();
  await revealAktNotes(review, it);
}

test('AKT exam: option notes stay hidden until submitted and opened in review', async ({ page }) => {
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  await page.goto('/practice?mode=exam&n=1');
  await expect(page.locator('.question .stem')).toBeVisible();
  const stem = await page.locator('.question .stem').textContent();
  const it = items.find(item => item.stem === stem);
  await expect(page.locator('.option-notes')).toHaveCount(0);
  await page.keyboard.press('A');
  await expect(page.locator('.options button[aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('.option-notes')).toHaveCount(0);
  await page.getByRole('button', { name: 'Review and submit' }).click();
  await expect(page.locator('.option-notes')).toHaveCount(0);
  await page.getByRole('button', { name: 'Submit now' }).click();
  await reviewAktNotes(page, it);
});

test('AKT review: every published item renders its own visible option notes', async ({ page }) => {
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  await page.goto(`/practice?mode=exam&n=${items.length}`);
  await expect(page.locator('.question .stem')).toBeVisible();
  const navigator = page.getByRole('list', { name: 'Question navigator' });
  if (!await navigator.isVisible()) await page.getByText('All questions', { exact: true }).click();
  await navigator.getByRole('button', { name: `Question ${items.length}`, exact: true }).click();
  await page.getByRole('button', { name: 'Review and submit' }).click();
  await page.getByRole('button', { name: 'Submit now' }).click();

  const cards = page.locator('details.card').filter({ has: page.locator('.option-notes') });
  await expect(cards).toHaveCount(items.length);
  // Inspect the real review DOM in one browser pass regardless of question order.
  const rendered = await cards.evaluateAll(nodes => nodes.map(card => {
    card.querySelector(':scope > summary').click();
    card.querySelector('.option-notes').closest('details').querySelector('summary').click();
    const rows = [...card.querySelectorAll('.option-notes li')];
    return [card.querySelector(':scope > p').textContent,
      rows.map(row => row.checkVisibility({ visibilityProperty: true }) ? row.textContent : null)];
  }));
  const byStem = new Map(rendered);
  expect(byStem.size).toBe(items.length);
  for (const item of items) {
    expect(byStem.get(item.stem), item.id).toEqual(
      item.options.map(o => `${o.key}. ${o.text}: ${item.option_notes[o.key]}`));
  }
});

test('footer names the operator and its ACN', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.site-footer')).toContainText('Operated by EyeX Pty Ltd (ACN 669 458 306)');
  await page.goto('/terms');
  await expect(page.locator('main')).toContainText('EyeX Pty Ltd (ACN 669 458 306, ABN pending registration)');
});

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

test('AKT plan updates when practice is completed in another tab', async ({ page, context }) => {
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  await page.goto('/akt');
  const hub = page.locator('[data-akt-hub]');
  const answered = hub.locator('.card').filter({ hasText: 'Answered on this device' }).locator('.stat');
  await expect(answered).toHaveText('0');
  await expect(hub).toContainText(`${items.length} not yet seen`);
  // Wait for the hub's own cached lookup so a late account refresh cannot pass this test.
  const account = await page.evaluate(async () => {
    const { getAuth } = await import(document.querySelector('script[src^="/js/auth.js"]').src);
    return getAuth();
  });
  expect(account.error).toBe(false);
  const practice = await context.newPage();
  await practice.goto('/practice?mode=tutor&n=1');
  await expect(practice.locator('.question .stem')).toBeVisible();
  await practice.keyboard.press('A');
  await expect(practice.locator('.explain')).toBeVisible();
  await practice.getByRole('button', { name: 'Finish' }).click();
  await expect(answered).toHaveText('1');
  await expect(hub).toContainText(`${items.length - 1} not yet seen`);
});

test('AKT plan moves focus to completion when the last item is answered elsewhere', async ({ page, context }) => {
  const { items } = await (await page.request.get('/data/akt-items.json')).json();
  const practice = await context.newPage();
  await practice.goto(`/practice?mode=tutor&n=${items.length}`);
  await expect(practice.locator('.question .stem')).toBeVisible();
  await page.goto('/akt');
  await page.bringToFront();
  const hub = page.locator('[data-akt-hub]');
  await hub.getByRole('link', { name: 'Start today' }).focus();
  // Use the actual tutor controls and answer key, without seeding a history.
  await practice.evaluate(bank => {
    const keys = new Map(bank.map(item => [item.stem, item.answer[0]]));
    for (let i = 0; i < bank.length; i++) {
      const key = keys.get(document.querySelector('.question .stem').textContent);
      const option = [...document.querySelectorAll('.options button')].find(b => b.querySelector('.key').textContent === key);
      option.click();
      if (i + 1 < bank.length) document.querySelector('.toolbar button:last-child').click();
    }
  }, items);
  await expect(hub.getByText('All caught up for today.')).toBeFocused();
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

test('Shadow review is usable before the comparison request completes', async ({ page, baseURL }) => {
  // Slow the real local response without replacing the request, bank or sitting.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditionsByRule', {
    offline: false,
    matchedNetworkConditions: [{
      urlPattern: new URL('/api/stats', baseURL).href, latency: 7000, downloadThroughput: -1, uploadThroughput: -1,
    }],
  });
  await page.goto('/practice?mode=shadow&preview=1');
  await expect(page.locator('.question .stem')).toBeVisible();
  await page.keyboard.press('A');
  const navigator = page.getByRole('list', { name: 'Question navigator' });
  if (!await navigator.isVisible()) await page.getByText('All questions', { exact: true }).click();
  await navigator.getByRole('button').last().click();
  await page.getByRole('button', { name: 'Review and submit' }).click();
  // Use the browser clock for both events, independent of Playwright action latency.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (!performance.getEntriesByName('shadow-review-ready').length &&
          document.querySelector('details.card > summary')?.checkVisibility()) {
        performance.mark('shadow-review-ready');
      }
      if (document.querySelector('[data-practice]').textContent.includes('The comparison is unavailable right now.')) {
        performance.mark('shadow-comparison-timeout');
        observer.disconnect();
      }
    });
    observer.observe(document.querySelector('[data-practice]'), { childList: true, subtree: true });
  });
  const response = page.waitForResponse('**/api/stats');
  await page.getByRole('button', { name: 'Submit now' }).click();
  await expect(page.getByRole('heading', { name: 'Review', exact: true })).toBeVisible();
  await expect(page.locator('.bars .bar-row').first()).toBeVisible();
  await page.locator('details.card > summary').first().click();
  await expect(page.locator('details.card[open] .lead').first()).toBeVisible();
  await expect(page.getByText('The comparison is unavailable right now.')).toBeVisible({ timeout: 9000 });
  const timing = (await response).request().timing();
  const [review, timeout] = await page.evaluate(() =>
    ['shadow-review-ready', 'shadow-comparison-timeout'].map(name =>
      performance.timeOrigin + performance.getEntriesByName(name)[0].startTime));
  expect(review).toBeLessThan(timeout);
  expect(timeout).toBeLessThan(timing.startTime + timing.responseStart);
  await expect(page.getByText('The comparison is unavailable right now.')).toBeVisible();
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

async function kfpCase(page, items) {
  const stem = await page.locator('.question .stem').textContent();
  return items.find((i) => i.stem === stem);
}

test('KFP: reached from /akt, select up to N, check, explanation and a full set to results', async ({ page }) => {
  const items = (await (await page.request.get('/data/kfp-items.json')).json()).items;
  await page.goto('/akt');
  await page.getByRole('link', { name: /KFP cases/ }).click();
  await expect(page).toHaveURL(/\/kfp$/);
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  const total = Number((await page.locator('.app-bar .muted').textContent()).match(/of (\d+)/)[1]);
  for (let n = 0; n < total; n += 1) {
    await expect(page.locator('.question .stem')).toBeVisible();
    const it = await kfpCase(page, items);
    const check = page.getByRole('button', { name: 'Check answer' });
    await expect(check).toBeDisabled();
    const wrong = it.options.filter((o) => !it.answer.includes(o.key)).map((o) => o.key);
    const picks = n === 0 ? [...it.answer.slice(1), wrong[0]] : it.answer;
    for (const k of picks) await page.locator(`.option[data-key="${k}"]`).click();
    // One more than asked is refused, not silently added.
    const extra = it.options.find((o) => !picks.includes(o.key)).key;
    await page.locator(`.option[data-key="${extra}"]`).click();
    await expect(page.locator(`.option[data-key="${extra}"]`)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(/Unselect one to change your answer/)).toBeVisible();
    await check.click();
    const explain = page.locator('.explain');
    const n1 = it.select_count;
    await expect(explain.locator('.pill')).toHaveText(n === 0 ? `${n1 - 1} of ${n1} correct` : `${n1} of ${n1} correct`);
    await expect(explain).toContainText(`Answer: ${it.answer.join(', ')}`);
    await expect(explain).toContainText(it.explanation.slice(0, 60));
    await expect(page.locator('.option.is-correct')).toHaveCount(n === 0 ? n1 - 1 : n1);
    if (n === 0) {
      await expect(page.locator('.option.is-wrong')).toHaveCount(1);
      await expect(page.locator('.option.is-missed')).toHaveCount(1);
      const about = explain.locator('details.about').filter({ hasText: 'About this question' });
      await expect(about).not.toHaveAttribute('open', '');
      await expect(about.getByText(/expert panel of AI clinician reviewers/)).toBeHidden();
      await about.locator('summary').click();
      await expect(about.getByText(`Last reviewed ${it.written}`)).toBeVisible();
      await expect(about.getByText(it.sources[0].title, { exact: false })).toBeVisible();
      await expectSourceLinks(about, it.sources);
      await expectOptionNotes(explain, it);
    }
    await page.getByRole('button', { name: n === total - 1 ? 'See results' : 'Next case' }).click();
  }
  await expect(page.getByRole('heading', { name: 'KFP practice: results' })).toBeVisible();
  const ids = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('examlet:v1:kfp-history'))));
  expect(ids.length).toBe(total);
  await page.reload();
  await expect(page.getByText(`${total} of ${items.length}`)).toBeVisible();
});

test('KFP: an unfinished set can be resumed', async ({ page }) => {
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  // The history lock is asynchronous. Wait for check() to finish rendering.
  await expect(page.getByRole('button', { name: 'Next case' })).toBeVisible();
  const progress = () => page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('examlet:v1:session:kfp'));
    const history = JSON.parse(localStorage.getItem('examlet:v1:kfp-history'));
    const id = session.ids[0];
    return { recorded: session.recorded[id], seen: history[id].seen };
  });
  expect(await progress()).toEqual({ recorded: true, seen: 1 });
  await page.getByRole('button', { name: 'Next case' }).click();
  const stem = await page.locator('.question .stem').textContent();
  await page.reload();
  await expect(page.getByText('Unfinished set')).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('.question .stem')).toHaveText(stem);
  await expect(page.locator('.app-bar .muted')).toHaveText(/^Case 2 of/);
  expect(await progress()).toEqual({ recorded: true, seen: 1 });
});

test('KFP: a stale Resume action cannot replace a completed set', async ({ page, context }) => {
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  const other = await context.newPage();
  await other.goto('/kfp');
  const resume = other.getByRole('button', { name: 'Resume' });
  await expect(resume).toBeVisible();
  await page.bringToFront();
  const count = await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:kfp')).ids.length);
  for (let i = 0; i < count; i++) {
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await page.getByRole('button', { name: i + 1 === count ? 'See results' : 'Next case' }).click();
  }
  await expect(page.getByRole('button', { name: 'Another set', exact: true })).toBeVisible();
  await other.bringToFront();
  await resume.click();
  await expect(other.getByRole('button', { name: /^Start \d+ cases$/ })).toBeVisible();
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:kfp')).finished)).toBe(true);
});

test('KFP: a superseded tab leaves the newer set intact', async ({ page, context }) => {
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await page.locator('.option').first().click();
  const other = await context.newPage();
  await other.goto('/kfp');
  await other.getByRole('button', { name: 'Start again' }).click();
  const current = () => other.evaluate(() => localStorage.getItem('examlet:v1:session:kfp'));
  const saved = await current();
  await page.bringToFront();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  expect(await current()).toBe(saved);
});

async function holdHistoryLock(context) {
  // A different tab holds the real browser lock until it closes.
  const busy = await context.newPage();
  await busy.goto('/kfp');
  await busy.evaluate(() => new Promise(resolve => {
    navigator.locks.request('examlet:history', () => {
      resolve();
      return new Promise(() => {});
    });
  }));
  return busy;
}

test('KFP: interrupted history writes recover once across two resumed tabs', async ({ page, context }) => {
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await page.locator('.option').first().click();
  const busy = await holdHistoryLock(context);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/History not saved yet/)).toBeVisible();
  const progress = () => page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('examlet:v1:session:kfp'));
    const history = JSON.parse(localStorage.getItem('examlet:v1:kfp-history'));
    const id = session.ids[0];
    return [session.checked[id], session.recorded[id], history?.[id]?.seen ?? 0];
  });
  expect(await progress()).toEqual([true, false, 0]);
  await busy.close();
  const other = await context.newPage();
  await Promise.all([page.reload(), other.goto('/kfp')]);
  await Promise.all([page, other].map(async tab => {
    await tab.getByRole('button', { name: 'Resume' }).click();
    await expect(tab.getByRole('button', { name: 'Next case' })).toBeVisible();
  }));
  expect(await progress()).toEqual([true, true, 1]);
});

async function reachPendingResults(page, context) {
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  const ids = await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:kfp')).ids);
  for (let i = 1; i < ids.length; i++) {
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await page.getByRole('button', { name: 'Next case' }).click();
  }
  const busy = await holdHistoryLock(context);
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await page.getByRole('button', { name: 'See results' }).click();
  const retry = page.getByRole('button', { name: 'Retry saving' });
  await expect(retry).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:session:kfp')).finished)).toBe(false);
  return { busy, retry, ids };
}

test('KFP: practice can continue while history is still unavailable', async ({ page, context }) => {
  const { busy } = await reachPendingResults(page, context);
  await page.getByRole('button', { name: 'Start another set without saving' }).click();
  await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
  await busy.close();
});

test('KFP: results keep the last pending answer retryable', async ({ page, context }) => {
  const { busy, retry, ids } = await reachPendingResults(page, context);
  await busy.close();
  await retry.click();
  // The pending screen also offers "Start another set without saving".
  await expect(page.getByRole('button', { name: 'Another set', exact: true })).toBeVisible();
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('examlet:v1:kfp-history')));
  for (const id of ids) expect(history[id].seen).toBe(1);
});

test('KFP: no review labels on the front end', async ({ page }) => {
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  const visible = await page.locator('main').innerText();
  expect(visible).not.toMatch(/pending|in progress|needs verification|AI-drafted|clinician review|draft|reviewers?:|panel:/i);
});

test('KFP and StAMPS do not render the string null for omitted optional nodes', async ({ page }) => {
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await expect(page.locator('.question .stem')).toBeVisible();
  await expect(page.locator('main').getByText('null', { exact: true })).toHaveCount(0);

  await page.goto('/stamps?s=stamps-004&mode=solo');
  await page.getByRole('button', { name: 'Start answering' }).click();
  await expect(page.locator('.prompt')).toBeVisible();
  await expect(page.locator('main').getByText('null', { exact: true })).toHaveCount(0);
});

for (const width of [375, 1280]) {
  for (const scheme of ['light', 'dark']) {
    test(`KFP answered case: axe ${scheme} ${width}px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: width === 375 ? 667 : 800 });
      await page.goto('/kfp');
      await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
      await page.locator('.option').first().click();
      await page.locator('.option').nth(1).click();
      await page.getByRole('button', { name: 'Check answer' }).click();
      await page.locator('.explain details.about summary').first().click();
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
}

test('KFP answered case: tap targets on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/kfp');
  await page.getByRole('button', { name: /^Start \d+ cases$/ }).click();
  await page.locator('.option').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  const small = await page.evaluate((min) => [...document.querySelectorAll('main button, main .btn, main summary')]
    .filter((n) => n.offsetParent !== null)
    .map((n) => ({ n, r: n.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 0 && r.height < min)
    .map(({ n, r }) => `${n.tagName}.${n.className} "${(n.textContent || '').trim().slice(0, 30)}" ${Math.round(r.height)}px`), 44);
  expect(small).toEqual([]);
});

test('StAMPS: every circuit in the data is offered, with the town profile, examiner pitfalls and a collapsed About', async ({ page }) => {
  const data = await (await page.request.get('/data/stamps.json')).json();
  const byId = Object.fromEntries(data.scenarios.map((s) => [s.id, s]));
  await page.goto('/stamps');
  await expect(page.getByText(`${data.scenarios.length} original scenarios in ${data.circuits.length} full circuits`)).toBeVisible();
  await expect(page.getByRole('heading', { name: `Your town: ${data.setting.name}` })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'More scenarios' })).toHaveCount(0);
  for (const c of data.circuits) {
    const section = page.locator('section.section').filter({ has: page.getByRole('heading', { name: c.title, exact: true }) });
    await expect(section.locator('.card h3')).toHaveText(c.scenario_ids.map((id) => byId[id].title));
    await expect(section.getByRole('link', { name: 'Run full circuit' })).toHaveAttribute('href', `/stamps?circuit=${c.id}`);
  }
  await expect(page.locator('body')).not.toContainText(/review pending|unverified|needs verification|reviewed by/i);

  const last = data.circuits[data.circuits.length - 1];
  await page.goto(`/stamps?circuit=${last.id}`);
  await expect(page.getByRole('heading', { name: `Read all ${last.scenario_ids.length} scenarios` })).toBeVisible();
  await expect(page.locator('summary', { hasText: `${data.setting.name} town profile` })).toBeVisible();
  await expect(page.locator('[data-stamps] .card h3')).toHaveText(last.scenario_ids.map((id) => byId[id].title));

  const sc = byId[last.scenario_ids[0]];
  await page.goto(`/stamps?s=${sc.id}&mode=examiner`);
  await expect(page.getByText('Critical errors to watch for')).toBeVisible();
  await expect(page.getByText(sc.pitfalls[0])).toBeVisible();
  await expect(page.locator('summary', { hasText: `${data.setting.name} town profile` })).toBeVisible();

  await page.goto(`/stamps?s=${sc.id}&mode=solo`);
  await expect(page.locator('summary', { hasText: `${data.setting.name} town profile` })).toBeVisible();
  await page.getByRole('button', { name: 'Start answering' }).click();
  for (let n = 1; n < sc.questions.length; n += 1) await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Finish and score' }).click();
  const about = page.locator('details.about').filter({ hasText: 'About this scenario' });
  await expect(about).not.toHaveAttribute('open', '');
  await expect(about.getByText(sc.sources[0].title, { exact: false })).toBeHidden();
  await about.locator('summary').click();
  await expect(about.getByText(sc.sources[0].title, { exact: false })).toBeVisible();
  await expectSourceLinks(about, sc.sources);
});

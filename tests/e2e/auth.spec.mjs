import { test, expect } from '@playwright/test';

const mockAuth = (page, payload) =>
  page.route('**/api/auth/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, ...payload }),
  }));

test('login page degrades gracefully when Google auth is not configured', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/login');
  await expect(page.getByText('Google sign-in is being configured right now.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to AKT practice' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('signed out with auth enabled: landing preview stays open, practice and shadow are gated', async ({ page }) => {
  await mockAuth(page, { enabled: true, user: null });

  await page.goto('/');
  await expect(page.locator('.nav .auth-link')).toHaveText('Sign in or join');
  await expect(page.locator('.nav .auth-link')).toHaveAttribute('href', /\/login\?next=/);
  for (let i = 0; i < 5; i += 1) {
    await expect(page.locator('.question .stem')).toBeVisible();
    await page.keyboard.press('A');
    await expect(page.locator('.explain')).toBeVisible();
    if (i < 4) await page.keyboard.press('ArrowRight');
  }
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with Google to keep practising' })).toBeVisible();

  let oauthUrl = null;
  await page.route('**/api/auth/google**', (route) => {
    oauthUrl = route.request().url();
    route.fulfill({ status: 200, contentType: 'text/plain', body: 'ok' });
  });

  await page.goto('/practice?mode=taste&n=50&timing=exam');
  await expect(page.locator('.auth-gate')).toBeVisible();
  await expect(page.locator('.question .stem')).toHaveCount(0);

  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.locator('main').getByText('null', { exact: true })).toHaveCount(0);

  await page.goto('/practice?mode=tutor');
  await expect(page.locator('.auth-gate')).toBeVisible();
  await expect(page.locator('.question .stem')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect.poll(() => oauthUrl).toContain('/api/auth/google?next=%2Fpractice%3Fmode%3Dtutor');

  await page.goto('/practice?mode=exam&n=50');
  await expect(page.locator('.auth-gate')).toBeVisible();
  await expect(page.locator('.question .stem')).toHaveCount(0);

  await page.goto('/shadow');
  await expect(page.locator('.auth-gate')).toBeVisible();
  await expect(page.locator('.question .stem')).toHaveCount(0);
});

test('signed in with auth enabled: practice unlocks, header shows user and sign out, founding pre-fills email', async ({ page }) => {
  await mockAuth(page, { enabled: true, user: { email: 'dr.jane@example.com', name: 'Jane' } });

  await page.goto('/practice?mode=tutor');
  await expect(page.locator('.question .stem')).toBeVisible();
  await expect(page.locator('.nav .auth-user')).toHaveText('Jane');
  await expect(page.locator('.nav').getByRole('button', { name: 'Sign out' })).toBeVisible();

  await page.goto('/founding');
  await expect(page.locator('#f-email')).toHaveValue('dr.jane@example.com');

  let logoutReq = null;
  await page.route('**/api/auth/logout', (route) => {
    logoutReq = route.request();
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.locator('.nav').getByRole('button', { name: 'Sign out' }).click();
  await expect.poll(() => logoutReq !== null).toBe(true);
  expect(logoutReq.method()).toBe('POST');
  expect(logoutReq.headers()['content-type']).toContain('application/json');
});

test('one mobile account link keeps the return destination and offers both options', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockAuth(page, { enabled: true, user: null });
  await page.goto('/akt');
  await page.getByLabel('Open menu').click();
  const account = page.locator('[data-auth-menu] a');
  await expect(account).toHaveText('Sign in or join');
  await expect(page.locator('.menu-panel a[href="/founding"]')).toHaveCount(0);
  await account.click();
  await expect(page).toHaveURL(/\/login\?next=%2Fakt$/);
  await expect(page.locator('[data-founding-form]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeDisabled();
  await page.locator('#login-adult').check();
  await page.route('**/api/auth/google**', route => route.fulfill({ body: 'ok' }));
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL(/google\?next=%2Fakt$/);
});

test('Google from Join free returns to the form without granting consent', async ({ page }) => {
  const auth = { enabled: true, user: null };
  await mockAuth(page, auth);
  await page.route('**/api/auth/google**', route => {
    auth.user = { email: 'member@example.com', name: 'Member' };
    const next = new URL(route.request().url()).searchParams.get('next');
    return route.fulfill({ status: 302, headers: { location: next } });
  });
  await page.goto('/founding');
  await page.locator('#login-adult').check();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL(/\/login#membership$/);
  await expect(page.locator('#f-email')).toHaveValue('member@example.com');
  await expect(page.locator('[data-founding-form] input:checked')).toHaveCount(0);
  await expect(page.locator('[data-founding-form] button')).toBeEnabled();
});

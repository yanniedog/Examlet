import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../../src/worker/index.js';
import { read } from '../helpers.mjs';
import { accountReturnPath, googleSignInUrl } from '../../src/js/auth.js';
import { loginErrorUrl, sanitizeNext } from '../../src/worker/auth.js';

test('sign-in retries keep the original destination without scrolling past the error', () => {
  const origin = 'http://127.0.0.1';
  const practice = read('dist/akt.html').match(/href="(\/practice\?mode=tutor)"/)[1];
  for (const next of [practice, accountReturnPath(new URL('/founding', origin))]) {
    const login = new URL(loginErrorUrl(origin, 'cancelled', next));
    assert.equal(login.pathname, '/login');
    assert.equal(login.hash, '');
    assert.deepEqual([...login.searchParams], [['error', 'cancelled'], ['next', next]]);
    const retry = new URL(googleSignInUrl(accountReturnPath(login)), origin);
    assert.equal(sanitizeNext(retry.searchParams.get('next')), next);
  }
  assert.equal(loginErrorUrl(origin, 'invalid_state'), origin + '/login?error=invalid_state');
});

test('The membership link takes precedence over practice until the learner goes back', () => {
  const practice = read('dist/akt.html').match(/href="(\/practice\?mode=tutor)"/)[1];
  const login = new URL('/login', 'http://127.0.0.1');
  const destination = () => {
    const url = new URL(googleSignInUrl(accountReturnPath(login)), login);
    return sanitizeNext(url.searchParams.get('next'));
  };
  assert.equal(destination(), '/akt');
  login.searchParams.set('next', practice);
  assert.equal(destination(), practice);
  login.hash = '#membership';
  assert.equal(destination(), '/login#membership');
  login.hash = '';
  assert.equal(destination(), practice);
  login.pathname = '/founding';
  assert.equal(destination(), '/login#membership');
});

test('unconfigured account lookup is signed out and issues no session', async () => {
  const response = await worker.fetch(new Request('http://127.0.0.1/api/auth/me'), {});
  assert.equal(response.status, 200);
  assert.equal(response.headers.has('set-cookie'), false);
  const account = await response.json();
  assert.equal(account.ok, true);
  assert.equal(account.enabled, false);
  assert.equal(account.user, null);
});

for (const page of ['login', 'founding']) {
  test(`/${page} keeps membership consent separate from sign-in`, () => {
    const html = read(`dist/${page}.html`);
    assert.match(html, /data-login-box/);
    assert.match(html, /id="membership"/);
    assert.match(html, /src="\/js\/forms\.js\?/);
    const forms = html.match(/<form\b[^>]*data-founding-form[^>]*>[\s\S]*?<\/form>/g) || [];
    assert.equal(forms.length, 1);
    const [form] = forms;
    assert.doesNotMatch(form, /data-login-box/);
    assert.match(form, /<input\b[^>]*type="email"[^>]*required/);
    assert.match(form, /<button\b[^>]*type="submit"[^>]*>Join as a founding member<\/button>/);
    const choices = form.match(/<input\b[^>]*type="checkbox"[^>]*>/g) || [];
    assert.equal(choices.length, 3);
    for (const name of ['adult', 'updates', 'results_email']) {
      const choice = choices.find(tag => tag.includes(`name="${name}"`));
      assert.ok(choice, name);
      assert.doesNotMatch(choice, /\b(?:checked|disabled)\b/i);
      assert.equal(/\brequired\b/i.test(choice), name === 'adult', name);
    }
  });
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../src/worker/index.js';
import {
  GOOGLE_AUTH_URL,
  GOOGLE_CERTS_URL,
  GOOGLE_TOKEN_URL,
  OAUTH_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  b64urlEncode,
  sanitizeNext,
  sha256B64url,
  signToken,
  verifyToken,
} from '../../src/worker/auth.js';
import { createD1 } from '../../scripts/d1-shim.mjs';
import { ROOT } from '../helpers.mjs';

const ORIGIN = 'https://examlet.com';
const ctx = { waitUntil() {} };
const CLIENT_ID = '123456-test.apps.googleusercontent.com';
const CLIENT_SECRET = 'test-client-secret';
const SESSION_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';

const makeEnv = (extra = {}) => ({
  DB: createD1(ROOT),
  WRITES: 'on',
  GOOGLE_CLIENT_ID: CLIENT_ID,
  GOOGLE_CLIENT_SECRET: CLIENT_SECRET,
  SESSION_SECRET,
  ...extra,
});

const getCookieValue = (res, name) => {
  for (const c of res.headers.getSetCookie()) {
    const first = c.split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0 && first.slice(0, eq).trim() === name) return first.slice(eq + 1);
  }
  return null;
};

const getCookieLine = (res, name) =>
  res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`)) || '';

const TEST_KID = 'examlet-test-kid';
let testKeys;
let testJwk;

async function ensureTestKeys() {
  if (testKeys) return;
  testKeys = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  testJwk = await crypto.subtle.exportKey('jwk', testKeys.publicKey);
  testJwk.kid = TEST_KID;
  testJwk.alg = 'RS256';
  testJwk.use = 'sig';
}

async function makeIdToken(claims, { kid = TEST_KID, sign = true } = {}) {
  await ensureTestKeys();
  const enc = new TextEncoder();
  const h = b64urlEncode(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid })));
  const p = b64urlEncode(enc.encode(JSON.stringify(claims)));
  if (!sign) return `${h}.${p}.sig`;
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', testKeys.privateKey, enc.encode(`${h}.${p}`)));
  return `${h}.${p}.${b64urlEncode(sig)}`;
}

function mockGoogleFetch(idToken) {
  return async (url) => {
    if (String(url) === GOOGLE_CERTS_URL) {
      return new Response(JSON.stringify({ keys: [testJwk] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ id_token: idToken }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

function oauthFlow(payload) {
  return payload?.flows?.at(-1) || payload;
}

test('auth disabled gracefully when secrets are missing or SESSION_SECRET is too short', async () => {
  for (const extra of [
    { GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', SESSION_SECRET: '' },
    { GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: CLIENT_SECRET, SESSION_SECRET: 'short' },
  ]) {
    const env = makeEnv(extra);
    const me = await worker.fetch(new Request(`${ORIGIN}/api/auth/me`), env, ctx);
    assert.equal(me.status, 200);
    assert.equal(me.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await me.json(), { ok: true, enabled: false, user: null });

    const start = await worker.fetch(new Request(`${ORIGIN}/api/auth/google`), env, ctx);
    assert.equal(start.status, 302);
    assert.equal(start.headers.get('location'), `${ORIGIN}/login?error=unavailable`);

    const shadow = await worker.fetch(new Request(`${ORIGIN}/api/e`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN },
      body: JSON.stringify({ kind: 'shadow', sitting: 'akt-2027.1', pct: 68 }),
    }), env, ctx);
    const RealDate = Date;
    const fixedMs = RealDate.parse('2027-01-05T00:00:00Z');
    globalThis.Date = class MockDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : [fixedMs])); }
      static now() { return fixedMs; }
    };
    try {
      const open = await worker.fetch(new Request(`${ORIGIN}/api/e`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: ORIGIN },
        body: JSON.stringify({ kind: 'shadow', sitting: 'akt-2027.1', pct: 68 }),
      }), env, ctx);
      assert.equal(open.status, 200);
    } finally {
      globalThis.Date = RealDate;
    }
    assert.notEqual(shadow.status, 401);
  }
});

test('sanitizeNext blocks open redirects and keeps safe relative paths', () => {
  assert.equal(sanitizeNext('/practice?mode=tutor&n=20'), '/practice?mode=tutor&n=20');
  assert.equal(sanitizeNext('/shadow#sit-title'), '/shadow#sit-title');
  for (const bad of [
    '',
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '/api/auth/google',
    '/akt\r\nSet-Cookie: bad=1',
    'javascript:alert(1)',
    `/${'a'.repeat(300)}`,
  ]) {
    assert.equal(sanitizeNext(bad), '/akt', `expected fallback for ${JSON.stringify(bad)}`);
  }
});

test('OAuth start sets signed PKCE cookie, canonicalizes www, and enforces rate limit', async () => {
  const env = makeEnv();
  const wwwRes = await worker.fetch(new Request('https://www.examlet.com/api/auth/google?next=%2Fshadow'), env, ctx);
  assert.equal(wwwRes.status, 302);
  assert.equal(wwwRes.headers.get('location'), 'https://examlet.com/api/auth/google?next=%2Fshadow');
  assert.equal(wwwRes.headers.getSetCookie().length, 0);

  const limited = await worker.fetch(
    new Request(`${ORIGIN}/api/auth/google`),
    makeEnv({ WRITE_LIMIT: { limit: async () => ({ success: false }) } }),
    ctx,
  );
  assert.equal(limited.status, 302);
  assert.equal(limited.headers.get('location'), `${ORIGIN}/login?error=rate`);

  const res = await worker.fetch(new Request(`${ORIGIN}/api/auth/google?next=%2Fpractice%3Fmode%3Dtutor%26n%3D20`), env, ctx);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const loc = new URL(res.headers.get('location'));
  assert.equal(`${loc.origin}${loc.pathname}`, GOOGLE_AUTH_URL);
  assert.equal(loc.searchParams.get('client_id'), CLIENT_ID);
  assert.equal(loc.searchParams.get('redirect_uri'), `${ORIGIN}/api/auth/google/callback`);
  assert.equal(loc.searchParams.get('response_type'), 'code');
  assert.equal(loc.searchParams.get('scope'), 'openid email profile');
  assert.equal(loc.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(loc.searchParams.get('prompt'), 'select_account');

  const cookieLine = getCookieLine(res, OAUTH_COOKIE);
  assert.match(cookieLine, /HttpOnly/);
  assert.match(cookieLine, /SameSite=Lax/);
  assert.match(cookieLine, /Path=\/api\/auth/);
  assert.match(cookieLine, /Secure/);

  const oauthVal = getCookieValue(res, OAUTH_COOKIE);
  const payload = oauthFlow(await verifyToken(oauthVal, SESSION_SECRET));
  assert.ok(payload);
  assert.equal(payload.state, loc.searchParams.get('state'));
  assert.equal(payload.nonce, loc.searchParams.get('nonce'));
  assert.equal(payload.next, '/practice?mode=tutor&n=20');
  assert.equal(await sha256B64url(payload.verifier), loc.searchParams.get('code_challenge'));
});

test('OAuth callback handles cancel, invalid state, happy path and bad id_token claims', async () => {
  const env = makeEnv();
  const start = await worker.fetch(new Request(`${ORIGIN}/api/auth/google?next=%2Fpractice%3Fmode%3Dtutor`), env, ctx);
  const loc = new URL(start.headers.get('location'));
  const oauthCookie = getCookieValue(start, OAUTH_COOKIE);
  const oauthPayload = oauthFlow(await verifyToken(oauthCookie, SESSION_SECRET));
  const cookieHeader = `${OAUTH_COOKIE}=${oauthCookie}`;

  // User cancelled at Google
  const cancelled = await worker.fetch(
    new Request(`${ORIGIN}/api/auth/google/callback?error=access_denied&state=${oauthPayload.state}`, { headers: { cookie: cookieHeader } }),
    env, ctx,
  );
  assert.equal(cancelled.status, 302);
  assert.equal(cancelled.headers.get('location'), `${ORIGIN}/login?error=cancelled&next=%2Fpractice%3Fmode%3Dtutor`);
  assert.match(getCookieLine(cancelled, OAUTH_COOKIE), /Max-Age=0/);

  // Missing cookie / mismatched state
  const badState = await worker.fetch(
    new Request(`${ORIGIN}/api/auth/google/callback?code=abc&state=wrong`, { headers: { cookie: cookieHeader } }),
    env, ctx,
  );
  assert.equal(badState.status, 302);
  assert.equal(badState.headers.get('location'), `${ORIGIN}/login?error=invalid_state`);

  const noCookie = await worker.fetch(
    new Request(`${ORIGIN}/api/auth/google/callback?code=abc&state=${oauthPayload.state}`),
    env, ctx,
  );
  assert.equal(noCookie.status, 302);
  assert.equal(noCookie.headers.get('location'), `${ORIGIN}/login?error=invalid_state`);

  const nowSec = Math.floor(Date.now() / 1000);
  const validClaims = {
    iss: 'https://accounts.google.com',
    aud: CLIENT_ID,
    exp: nowSec + 3600,
    nonce: oauthPayload.nonce,
    sub: 'google-sub-123',
    email: 'Dr.Jane@Example.com',
    email_verified: true,
    given_name: 'Jane',
  };

  const origFetch = globalThis.fetch;
  try {
    // Reject bad claims
    for (const override of [
      { iss: 'https://evil.example' },
      { aud: 'wrong-client' },
      { exp: nowSec - 10 },
      { nonce: 'wrong-nonce' },
      { email_verified: false },
    ]) {
      globalThis.fetch = mockGoogleFetch(await makeIdToken({ ...validClaims, ...override }));
      const res = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/google/callback?code=abc&state=${oauthPayload.state}`, { headers: { cookie: cookieHeader } }),
        env, ctx,
      );
      assert.equal(res.status, 302);
      assert.equal(res.headers.get('location'), `${ORIGIN}/login?error=oauth_failed&next=%2Fpractice%3Fmode%3Dtutor`);
      assert.equal(getCookieValue(res, SESSION_COOKIE), null);
    }

    // Happy path
    let seenCall = null;
    const signed = await makeIdToken(validClaims);
    globalThis.fetch = async (url, init) => {
      if (String(url) === GOOGLE_TOKEN_URL) seenCall = { url: String(url), method: init.method, body: init.body.toString() };
      return mockGoogleFetch(signed)(url, init);
    };

    globalThis.fetch = mockGoogleFetch(await makeIdToken(validClaims, { sign: false }));
    const unsigned = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/google/callback?code=abc&state=${oauthPayload.state}`, { headers: { cookie: cookieHeader } }),
      env, ctx,
    );
    assert.equal(unsigned.status, 302);
    assert.equal(unsigned.headers.get('location'), `${ORIGIN}/login?error=oauth_failed&next=%2Fpractice%3Fmode%3Dtutor`);

    globalThis.fetch = async (url, init) => {
      if (String(url) === GOOGLE_TOKEN_URL) seenCall = { url: String(url), method: init.method, body: init.body.toString() };
      return mockGoogleFetch(signed)(url, init);
    };
    const okRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/google/callback?code=auth-code-1&state=${oauthPayload.state}`, { headers: { cookie: cookieHeader } }),
      env, ctx,
    );
    assert.equal(seenCall.url, GOOGLE_TOKEN_URL);
    assert.equal(seenCall.method, 'POST');
    const sent = new URLSearchParams(seenCall.body);
    assert.equal(sent.get('code'), 'auth-code-1');
    assert.equal(sent.get('client_id'), CLIENT_ID);
    assert.equal(sent.get('client_secret'), CLIENT_SECRET);
    assert.equal(sent.get('redirect_uri'), `${ORIGIN}/api/auth/google/callback`);
    assert.equal(sent.get('grant_type'), 'authorization_code');
    assert.equal(sent.get('code_verifier'), oauthPayload.verifier);
    assert.equal(await sha256B64url(sent.get('code_verifier')), loc.searchParams.get('code_challenge'));

    assert.equal(okRes.status, 302);
    assert.equal(okRes.headers.get('location'), `${ORIGIN}/practice?mode=tutor`);
    assert.match(getCookieLine(okRes, OAUTH_COOKIE), /Max-Age=0/);
    const sessionLine = getCookieLine(okRes, SESSION_COOKIE);
    assert.match(sessionLine, /HttpOnly/);
    assert.match(sessionLine, /SameSite=Lax/);
    assert.match(sessionLine, /Path=\//);
    assert.match(sessionLine, new RegExp(`Max-Age=${SESSION_TTL_SECONDS}`));
    assert.match(sessionLine, /Secure/);

    const sessionToken = getCookieValue(okRes, SESSION_COOKIE);
    const me = await worker.fetch(new Request(`${ORIGIN}/api/auth/me`, {
      headers: { cookie: `${SESSION_COOKIE}=${sessionToken}` },
    }), env, ctx);
    assert.deepEqual(await me.json(), { ok: true, enabled: true, user: { email: 'dr.jane@example.com', name: 'Jane' } });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('tampered/expired session cookie is rejected and logout enforces origin + JSON', async () => {
  const env = makeEnv();
  const nowSec = Math.floor(Date.now() / 1000);
  const valid = await signToken({ v: 1, sub: 's1', email: 'a@b.co', name: 'A', iat: nowSec, exp: nowSec + 60 }, SESSION_SECRET);
  const sigAt = valid.lastIndexOf('.') + 1;
  const tampered = `${valid.slice(0, sigAt)}${valid[sigAt] === 'A' ? 'B' : 'A'}${valid.slice(sigAt + 1)}`;
  const expired = await signToken({ v: 1, sub: 's1', email: 'a@b.co', name: 'A', iat: nowSec - 120, exp: nowSec - 10 }, SESSION_SECRET);

  for (const tok of [tampered, expired]) {
    const r = await worker.fetch(new Request(`${ORIGIN}/api/auth/me`, {
      headers: { cookie: `${SESSION_COOKIE}=${tok}` },
    }), env, ctx);
    assert.deepEqual(await r.json(), { ok: true, enabled: true, user: null });
  }

  const badOrigin = await worker.fetch(new Request(`${ORIGIN}/api/auth/logout`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
    body: '{}',
  }), env, ctx);
  assert.equal(badOrigin.status, 403);

  const ok = await worker.fetch(new Request(`${ORIGIN}/api/auth/logout`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: '{}',
  }), env, ctx);
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true });
  assert.match(getCookieLine(ok, SESSION_COOKIE), /Max-Age=0/);
});

test('Shadow Sitting POST requires auth when enabled without spending budget', async () => {
  const env = makeEnv();
  // Use a real timestamp inside the Shadow Sitting window (2027-01-03..10) by signing a session token for then.
  const nowSec = Math.floor(Date.now() / 1000);
  const unauth = await worker.fetch(new Request(`${ORIGIN}/api/e`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify({ kind: 'shadow', sitting: 'akt-2027.1', pct: 70 }),
  }), env, ctx);
  // Outside window -> validate returns 400 before auth check; verify inside window with Date mock.
  const RealDate = Date;
  const fixedMs = RealDate.parse('2027-01-05T00:00:00Z');
  globalThis.Date = class MockDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [fixedMs])); }
    static now() { return fixedMs; }
  };
  try {
    const blocked = await worker.fetch(new Request(`${ORIGIN}/api/e`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN },
      body: JSON.stringify({ kind: 'shadow', sitting: 'akt-2027.1', pct: 70 }),
    }), env, ctx);
    assert.equal(blocked.status, 401);
    const body = await blocked.json();
    assert.equal(body.error.code, 'auth_required');
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) c FROM budget').get().c, 0);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) c FROM counters').get().c, 0);

    const fixedSec = Math.floor(fixedMs / 1000);
    const session = await signToken({
      v: 1, sub: 'sub-99', email: 'reg@example.com', name: 'Sam', iat: fixedSec, exp: fixedSec + 3600,
    }, SESSION_SECRET);
    const allowed = await worker.fetch(new Request(`${ORIGIN}/api/e`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: `${SESSION_COOKIE}=${session}` },
      body: JSON.stringify({ kind: 'shadow', sitting: 'akt-2027.1', pct: 70 }),
    }), env, ctx);
    assert.equal(allowed.status, 200);
    assert.equal(env.DB.raw.prepare("SELECT n FROM counters WHERE metric = 'shadow:akt-2027.1' AND k2 = '070'").get().n, 1);
    assert.equal(env.DB.raw.prepare('SELECT COUNT(*) c FROM members').get().c, 0);
  } finally {
    globalThis.Date = RealDate;
  }
  assert.ok(unauth.status === 400 || unauth.status === 401);
  assert.ok(nowSec > 0);
});

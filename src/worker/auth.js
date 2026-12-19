// Server-side Google OAuth 2.0 (Authorization Code + PKCE) with stateless HMAC-SHA256 cookies.
// Zero runtime dependencies, zero D1 calls, zero third-party browser scripts.
export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
export const SESSION_COOKIE = 'examlet_session';
export const OAUTH_COOKIE = 'examlet_oauth';
export const SESSION_TTL_SECONDS = 60 * 24 * 60 * 60;
const OAUTH_TTL_SECONDS = 600;
const ALLOWED_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);
const CANONICAL_ORIGIN = 'https://examlet.com';
const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};
const enc = new TextEncoder();
const dec = new TextDecoder();

const jsonReply = (status, body, extraHeaders = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extraHeaders } });

const failJson = (status, code, message) => jsonReply(status, { ok: false, error: { code, message } });

export function isAuthEnabled(env) {
  return (
    typeof env?.GOOGLE_CLIENT_ID === 'string' &&
    env.GOOGLE_CLIENT_ID.trim().length > 0 &&
    typeof env?.GOOGLE_CLIENT_SECRET === 'string' &&
    env.GOOGLE_CLIENT_SECRET.trim().length > 0 &&
    typeof env?.SESSION_SECRET === 'string' &&
    env.SESSION_SECRET.trim().length >= 32
  );
}

export function b64urlEncode(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(str) {
  if (typeof str !== 'string' || !/^[A-Za-z0-9\-_]*$/.test(str)) return null;
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  try {
    const bin = atob(padded + '='.repeat(padLen));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function randomToken(bytes = 32) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return b64urlEncode(buf);
}

export async function sha256B64url(text) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return b64urlEncode(new Uint8Array(digest));
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signToken(payload, secret) {
  const payloadB64 = b64urlEncode(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64)));
  return `${payloadB64}.${b64urlEncode(sig)}`;
}

export async function verifyToken(token, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const dot = token.indexOf('.');
  if (dot <= 0 || dot !== token.lastIndexOf('.')) return null;
  const payloadB64 = token.slice(0, dot);
  const sigBytes = b64urlDecode(token.slice(dot + 1));
  if (!sigBytes || !sigBytes.length) return null;
  const key = await importHmacKey(secret);
  const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payloadB64));
  if (!valid) return null;
  const payloadBytes = b64urlDecode(payloadB64);
  if (!payloadBytes) return null;
  let payload;
  try { payload = JSON.parse(dec.decode(payloadBytes)); } catch { return null; }
  if (!payload || typeof payload !== 'object' || typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  return payload;
}

function parseCookies(header) {
  const map = new Map();
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (name && !map.has(name)) map.set(name, val);
  }
  return map;
}

function cookieAttrs(url, { path, maxAge }) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  const domain = /(^|\.)examlet\.com$/i.test(url.hostname) ? '; Domain=.examlet.com' : '';
  return `HttpOnly; SameSite=Lax; Path=${path}; Max-Age=${maxAge}${secure}${domain}`;
}

export function sanitizeNext(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 256) return '/akt';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\x00-\x1f\x7f]/.test(raw)) return '/akt';
  let u;
  try { u = new URL(raw, CANONICAL_ORIGIN); } catch { return '/akt'; }
  if (u.origin !== CANONICAL_ORIGIN || !u.pathname.startsWith('/') || u.pathname.startsWith('/api/')) return '/akt';
  return u.pathname + u.search + u.hash;
}

function decodeJwtPart(part) {
  const bytes = b64urlDecode(part);
  if (!bytes) return null;
  try {
    const obj = JSON.parse(dec.decode(bytes));
    return obj && typeof obj === 'object' ? obj : null;
  } catch {
    return null;
  }
}

async function verifyGoogleIdToken(jwt) {
  if (typeof jwt !== 'string' || jwt.length > 8192) return null;
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  const header = decodeJwtPart(parts[0]);
  const claims = decodeJwtPart(parts[1]);
  const signature = b64urlDecode(parts[2]);
  if (!header || !claims || !signature || header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
  let jwks;
  try {
    const certsRes = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(10000) });
    if (!certsRes.ok) return null;
    jwks = await certsRes.json();
  } catch {
    return null;
  }
  const jwk = Array.isArray(jwks?.keys) ? jwks.keys.find((k) => k && k.kid === header.kid) : null;
  if (!jwk) return null;
  try {
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, enc.encode(`${parts[0]}.${parts[1]}`));
    return ok ? claims : null;
  } catch {
    return null;
  }
}

function pendingFlows(oauth) {
  if (!oauth || typeof oauth !== 'object') return [];
  if (Array.isArray(oauth.flows)) return oauth.flows.filter((f) => f && typeof f.state === 'string');
  if (typeof oauth.state === 'string') return [oauth];
  return [];
}

export async function getSessionUser(request, env, nowSec = Math.floor(Date.now() / 1000)) {
  if (!isAuthEnabled(env)) return null;
  const cookies = parseCookies(request.headers.get('cookie'));
  const raw = cookies.get(SESSION_COOKIE);
  if (!raw) return null;
  const payload = await verifyToken(raw, env.SESSION_SECRET.trim(), nowSec);
  if (!payload || payload.v !== 1) return null;
  if (typeof payload.sub !== 'string' || typeof payload.email !== 'string' || typeof payload.name !== 'string') return null;
  return { sub: payload.sub, email: payload.email, name: payload.name };
}

export function loginErrorUrl(origin, code, next) {
  const login = new URL('/login', origin);
  login.searchParams.set('error', code);
  if (next) login.searchParams.set('next', sanitizeNext(next));
  return login.href;
}

function redirectWithCookies(location, cookies = []) {
  const headers = new Headers({
    location,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  for (const c of cookies) headers.append('set-cookie', c);
  return new Response(null, { status: 302, headers });
}

export async function handleAuth(request, env) {
  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === '/api/auth/me' && request.method === 'GET') {
    if (!isAuthEnabled(env)) return jsonReply(200, { ok: true, enabled: false, user: null });
    const user = await getSessionUser(request, env);
    return jsonReply(200, { ok: true, enabled: true, user: user ? { email: user.email, name: user.name } : null });
  }

  if (pathname === '/api/auth/google' && request.method === 'GET') {
    if (!isAuthEnabled(env)) return redirectWithCookies(`${url.origin}/login?error=unavailable`);
    if (url.hostname === 'www.examlet.com') {
      return redirectWithCookies(`${CANONICAL_ORIGIN}/api/auth/google${url.search}`);
    }
    if (env.WRITE_LIMIT) {
      const { success } = await env.WRITE_LIMIT.limit({ key: `auth:${request.headers.get('cf-connecting-ip') || 'unknown'}` });
      if (!success) return redirectWithCookies(`${url.origin}/login?error=rate`);
    }
    const clientId = env.GOOGLE_CLIENT_ID.trim();
    const secret = env.SESSION_SECRET.trim();
    const state = randomToken(24);
    const nonce = randomToken(24);
    const verifier = randomToken(32);
    const challenge = await sha256B64url(verifier);
    const next = sanitizeNext(url.searchParams.get('next'));
    const exp = Math.floor(Date.now() / 1000) + OAUTH_TTL_SECONDS;
    const cookies = parseCookies(request.headers.get('cookie'));
    const existing = cookies.get(OAUTH_COOKIE) ? await verifyToken(cookies.get(OAUTH_COOKIE), secret) : null;
    const flows = pendingFlows(existing).concat([{ state, nonce, verifier, next }]).slice(-3);
    const signed = await signToken({ v: 1, flows, exp }, secret);

    const authUrl = new URL(GOOGLE_AUTH_URL);
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', `${url.origin}/api/auth/google/callback`);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('nonce', nonce);
    authUrl.searchParams.set('code_challenge', challenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('prompt', 'select_account');

    return redirectWithCookies(authUrl.toString(), [
      `${OAUTH_COOKIE}=${signed}; ${cookieAttrs(url, { path: '/api/auth', maxAge: OAUTH_TTL_SECONDS })}`,
    ]);
  }

  if (pathname === '/api/auth/google/callback' && request.method === 'GET') {
    const clearOauth = `${OAUTH_COOKIE}=; ${cookieAttrs(url, { path: '/api/auth', maxAge: 0 })}`;
    let retryNext;
    const failRedirect = (code) => redirectWithCookies(loginErrorUrl(url.origin, code, retryNext), [clearOauth]);

    if (!isAuthEnabled(env)) return failRedirect('unavailable');
    if (env.WRITE_LIMIT) {
      const { success } = await env.WRITE_LIMIT.limit({ key: `auth:${request.headers.get('cf-connecting-ip') || 'unknown'}` });
      if (!success) return redirectWithCookies(`${url.origin}/login?error=rate`);
    }

    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const cookies = parseCookies(request.headers.get('cookie'));
    const rawOauth = cookies.get(OAUTH_COOKIE);
    const nowSec = Math.floor(Date.now() / 1000);
    const secret = env.SESSION_SECRET.trim();
    const clientId = env.GOOGLE_CLIENT_ID.trim();
    const clientSecret = env.GOOGLE_CLIENT_SECRET.trim();

    const oauthBag = rawOauth ? await verifyToken(rawOauth, secret, nowSec) : null;
    const oauth = pendingFlows(oauthBag).find((f) => state && timingSafeEqual(f.state, state)) || null;
    if (!oauth || !state) {
      return failRedirect('invalid_state');
    }
    // Use only the matched flow's original destination, never callback query data.
    retryNext = oauth.next;
    const errParam = url.searchParams.get('error');
    if (errParam) return failRedirect(errParam === 'access_denied' ? 'cancelled' : 'oauth_failed');
    if (!code) return failRedirect('invalid_state');

    let tokenData;
    try {
      const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: `${url.origin}/api/auth/google/callback`,
          grant_type: 'authorization_code',
          code_verifier: oauth.verifier,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!tokenRes.ok) return failRedirect('oauth_failed');
      tokenData = await tokenRes.json();
    } catch {
      return failRedirect('oauth_failed');
    }

    const claims = await verifyGoogleIdToken(tokenData?.id_token);
    if (
      !claims ||
      !ALLOWED_ISSUERS.has(claims.iss) ||
      claims.aud !== clientId ||
      typeof claims.exp !== 'number' ||
      claims.exp <= nowSec ||
      typeof claims.nonce !== 'string' ||
      !timingSafeEqual(claims.nonce, oauth.nonce) ||
      typeof claims.sub !== 'string' ||
      claims.sub.length === 0 ||
      claims.sub.length > 255 ||
      typeof claims.email !== 'string' ||
      claims.email.length === 0 ||
      claims.email.length > 254 ||
      claims.email_verified !== true
    ) {
      return failRedirect('oauth_failed');
    }

    const email = claims.email.toLowerCase();
    const rawName = typeof claims.given_name === 'string' && claims.given_name.trim()
      ? claims.given_name
      : typeof claims.name === 'string' && claims.name.trim()
        ? claims.name
        : email.split('@')[0];
    const name = rawName.trim().slice(0, 80);

    const sessionToken = await signToken({
      v: 1,
      sub: claims.sub,
      email,
      name,
      iat: nowSec,
      exp: nowSec + SESSION_TTL_SECONDS,
    }, secret);

    const dest = `${url.origin}${sanitizeNext(oauth.next)}`;
    const remaining = pendingFlows(oauthBag).filter((f) => f.state !== oauth.state);
    const oauthCookie = remaining.length
      ? `${OAUTH_COOKIE}=${await signToken({ v: 1, flows: remaining, exp: oauthBag.exp }, secret)}; ${cookieAttrs(url, { path: '/api/auth', maxAge: OAUTH_TTL_SECONDS })}`
      : clearOauth;
    return redirectWithCookies(dest, [
      `${SESSION_COOKIE}=${sessionToken}; ${cookieAttrs(url, { path: '/', maxAge: SESSION_TTL_SECONDS })}`,
      oauthCookie,
    ]);
  }

  if (pathname === '/api/auth/logout' && request.method === 'POST') {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return failJson(403, 'origin', 'Forbidden.');
    if (!(request.headers.get('content-type') || '').startsWith('application/json')) return failJson(415, 'type', 'Send JSON.');
    return jsonReply(200, { ok: true }, {
      'set-cookie': `${SESSION_COOKIE}=; ${cookieAttrs(url, { path: '/', maxAge: 0 })}`,
    });
  }

  return null;
}

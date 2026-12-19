// Google sign-in client helpers. Zero third-party scripts, no innerHTML (Trusted Types CSP).
import { $, el, clear, append } from './core.js';

const LOGIN_ERRORS = {
  cancelled: 'Sign-in was cancelled. You can try again whenever you are ready.',
  invalid_state: 'Your sign-in session expired or did not match. Please try again.',
  oauth_failed: 'Could not complete Google sign-in. Please try again.',
  rate: 'Too many sign-in attempts. Please wait a minute and try again.',
  unavailable: 'Google sign-in is not configured right now.',
};

let authPromise = null;
export function getAuth(force = false) {
  if (!authPromise || force) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const lookup = fetch('/api/auth/me', { credentials: 'same-origin', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => (data && data.ok ? { enabled: Boolean(data.enabled), user: data.user || null, error: false } : { enabled: true, user: null, error: true }))
      .catch(() => ({ enabled: true, user: null, error: true }))
      .finally(() => clearTimeout(timeout))
      // A newer focus, storage or retry lookup owns the session for every caller.
      .then(result => authPromise === lookup ? result : getAuth());
    authPromise = lookup;
  }
  return authPromise;
}

export function accountReturnPath(url) {
  if (url.pathname === '/founding' || url.hash === '#membership') return '/login#membership';
  return url.searchParams.get('next') || '/akt';
}

export function googleSignInUrl(next) {
  const target = next || `${location.pathname}${location.search}`;
  return `/api/auth/google?next=${encodeURIComponent(target)}`;
}

function googleIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'google-icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('d', 'M21.8 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.46ZM12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.92.62-2.1.98-3.47.98-2.67 0-4.93-1.8-5.74-4.22H2.85v2.64A10 10 0 0 0 12 22ZM6.26 13.73a6 6 0 0 1 0-3.82V7.27H2.85a10 10 0 0 0 0 9.1l3.41-2.64ZM12 5.69c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.64 14.76 1.64 12 1.64a10 10 0 0 0-9.15 5.63l3.41 2.64C7.07 7.49 9.33 5.69 12 5.69Z');
  svg.append(path);
  return svg;
}

export function googleButton(label = 'Sign in with Google', next, cls = 'btn btn-lg btn-google') {
  return el('button', {
    type: 'button',
    class: cls,
    onclick: () => { location.assign(googleSignInUrl(typeof next === 'function' ? next() : next)); },
  }, googleIcon(), label);
}

export async function signOut() {
  try {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) throw new Error('logout failed');
  } catch {
    const navSlot = $('[data-auth-nav]');
    if (navSlot) navSlot.append(el('span', { class: 'status status-bad', role: 'status', text: 'Could not sign out. Please try again.' }));
    return;
  }
  authPromise = null;
  try { localStorage.setItem('examlet:v1:auth-ping', String(Date.now())); } catch { /* ignore */ }
  if (location.pathname === '/practice') location.assign('/akt');
  else location.reload();
}

export function renderAuthGate(root, { title, description, next } = {}) {
  clear(root).append(el('section', { class: 'card auth-gate', 'aria-labelledby': 'auth-gate-title' },
    el('h2', { id: 'auth-gate-title', text: title || 'Sign in with Google to continue' }),
    el('p', { text: description || 'You can try five questions free on the home page. Sign in with your Google account to unlock full AKT practice, timed simulations, your daily plan and the Shadow Sitting. Free during alpha.' }),
    el('div', { class: 'row' },
      googleButton('Sign in with Google', next),
      el('a', { class: 'btn btn-ghost', href: '/#try', text: 'Try 5 free questions' })),
    el('p', { class: 'muted small' },
      'We use your Google email and name only to keep you signed in. Your practice progress stays on this device. ',
      el('a', { href: '/privacy', text: 'Privacy Policy' }),
      ' · ',
      el('a', { href: '/terms', text: 'Terms of Use' }),
      '.')));
}

function loginHref() {
  if ($('[data-login-box]')) return location.pathname + location.search + location.hash;
  const next = `${location.pathname}${location.search}`;
  return `/login?next=${encodeURIComponent(next)}`;
}

async function hydrateHeader() {
  const navSlot = $('[data-auth-nav]');
  const menuSlot = $('[data-auth-menu]');
  if (!navSlot && !menuSlot) return;
  const auth = await getAuth();
  if (auth.error) return;
  if (!auth.enabled) return;

  if (auth.user) {
    if (navSlot) {
      clear(navSlot).append(
        el('a', { href: '/login', class: 'auth-user', title: auth.user.email, text: auth.user.name }),
        el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Sign out', onclick: signOut }),
      );
      navSlot.classList.remove('hidden');
    }
    if (menuSlot) {
      clear(menuSlot).append(
        el('a', { href: '/login', class: 'auth-menu-user muted small', text: `Signed in as ${auth.user.name}` }),
        el('button', { type: 'button', class: 'btn btn-ghost btn-sm auth-menu-btn', text: 'Sign out', onclick: signOut }),
      );
      menuSlot.classList.remove('hidden');
    }
  } else {
    const href = loginHref();
    if (navSlot) {
      clear(navSlot).append(el('a', {
        class: 'auth-link',
        href,
        'aria-current': $('[data-login-box]') ? 'page' : false,
        text: 'Sign in or join',
      }));
      navSlot.classList.remove('hidden');
    }
    if (menuSlot) {
      clear(menuSlot).append(el('a', { href, text: 'Sign in or join' }));
      menuSlot.classList.remove('hidden');
    }
  }
}

async function hydrateLoginPage() {
  const box = $('[data-login-box]');
  if (!box) return;
  const params = new URLSearchParams(location.search);
  const errCode = params.get('error') || '';
  const auth = await getAuth();

  if (auth.error) {
    clear(box).append(
      el('p', { class: 'status status-bad', role: 'status', text: 'Could not check sign-in. Please try again.' }),
      el('button', { type: 'button', class: 'btn', text: 'Try again', onclick: refreshAuthUi }));
    return;
  }

  if (!auth.enabled) {
    clear(box).append(
      el('div', { class: 'note' },
        el('p', { text: 'Google sign-in is being configured right now. Full practice features remain open while sign-in is being set up.' })),
      el('div', { class: 'row' },
        el('a', { class: 'btn', href: '/akt', text: 'Go to AKT practice' }),
        el('a', { class: 'btn btn-ghost', href: '#membership', text: 'View free membership form' })));
    return;
  }

  if (auth.user) {
    clear(box).append(
      el('p', { text: `Signed in as ${auth.user.name} (${auth.user.email}).` }),
      el('div', { class: 'row' },
        el('a', { class: 'btn', href: '/akt', text: 'Continue to AKT practice' }),
        el('a', { class: 'btn btn-ghost', href: '/shadow', text: 'Shadow Sitting' }),
        el('button', { type: 'button', class: 'btn btn-ghost', text: 'Sign out', onclick: signOut })));
    return;
  }

  const errMsg = LOGIN_ERRORS[errCode];
  const adult = el('input', { type: 'checkbox', id: 'login-adult' });
  // The membership link and Back change the fragment without rebuilding the button.
  const signIn = googleButton('Sign in with Google', () => accountReturnPath(new URL(location.href)));
  signIn.disabled = true;
  adult.addEventListener('change', () => { signIn.disabled = !adult.checked; });
  append(clear(box),
    errMsg ? el('p', { class: 'status status-bad', role: 'status', text: errMsg }) : null,
    el('p', { text: 'Sign in for timed simulations, your daily plan and the Shadow Sitting.' }),
    el('label', { class: 'check', for: 'login-adult' }, adult, el('span', { text: 'I am 18 or older.' })),
    el('div', { class: 'row' },
      signIn,
      el('a', { class: 'btn btn-ghost', href: '#membership', text: 'View free membership form' })),
    el('p', { class: 'muted small' },
      'You must be 18 or older. By signing in you agree to the ',
      el('a', { href: '/terms', text: 'Terms of Use' }),
      ' and ',
      el('a', { href: '/privacy', text: 'Privacy Policy' }),
      '. Your practice history stays on this device.'));
}

function refreshAuthUi() {
  getAuth(true).then(() => {
    hydrateHeader().catch(() => {});
    hydrateLoginPage().catch(() => {});
  }).catch(() => {});
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('focus', refreshAuthUi);
  if ($('[data-login-box]')) {
    window.addEventListener('hashchange', () => { hydrateHeader().catch(() => {}); });
  }
  window.addEventListener('storage', (e) => { if (e.key === 'examlet:v1:auth-ping') refreshAuthUi(); });
  hydrateHeader().catch(() => { /* header degrades gracefully */ });
  hydrateLoginPage().catch(() => { /* login box degrades gracefully */ });
}

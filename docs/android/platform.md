# Android: platform decision and repo plan (platform engineer, 19 Dec 2026)

## 1. Decision: PWA + Trusted Web Activity (Bubblewrap), on Google Play

| | (a) PWA + TWA | (b) Capacitor | (c) Kotlin/Compose |
|---|---|---|---|
| Parity | Automatic: the app *is* examlet.com in Chrome. Every web PR ships to Android same day, no store review. | Same web code, but in an Android WebView. Our CSP, cookies and auth break (see sign-in). | Rewrite of every flow. Permanent drift. |
| Cost | US$25 one-off Play fee. Hosting unchanged. | Same + plugin upkeep. | Same + 2nd codebase. |
| AI-agent maintenance | ~10 generated files, touched rarely. Agents keep working in vanilla JS. | npm deps (ADR under RB-4.1), native plugins, WebView quirks. | Kotlin, Gradle, Compose, 2 test suites. |
| Offline | Service worker (needed for the web anyway). | Bundled assets, but then content updates need store releases or a custom loader. | Custom sync layer. |
| Recording | Chrome MediaRecorder, mic prompt by Chrome. No app permission. | WebView needs native RECORD_AUDIO glue. | Native recorder to build. |
| Google sign-in | Works as-is: TWA is Chrome, shares cookies, and the redirect to accounts.google.com is a normal browser navigation. | Google blocks OAuth in embedded WebViews (since 30 Sep 2021, `disallowed_useragent`) [6]. Needs a native Credential Manager plugin plus a new Worker ID-token endpoint. | Native Credential Manager plus a new Worker endpoint. |
| Reminders | On-device calendar (see §3). | Local notifications plugin. | AlarmManager. |

**Pick (a).** It is the only option where "no feature gaps" is true by construction and that costs no extra code to keep true. Mobile-first quality is a web job (layout, tap targets, minimal text). It applies to both surfaces at once, and our Playwright tests already gate it at 320 to 375 px.
`fallbackType: "customtabs"` covers devices without a TWA-capable browser.

## 2. Verified facts (checked 17 to 19 Dec 2026)

- **Play fee:** "There is a US$25 one-time registration fee" [1]. **This needs Jay's yes (RB-0.1, RB-7.4).**
- **Organisation account:** "You can't create an organization developer account without a valid D-U-N-S number" [2]. Also required: legal name and address from a linked Google payments profile, org phone, contacts, and an org website [2]. "All organizations should be able to apply for a DUNS number for free from Dun & Bradstreet" ("30-day free service") [3].
  - **ABN:** Google lists no Australian registration-number requirement [3]. D-U-N-S is issued to a legal entity, and EyeX Pty Ltd exists on the ASIC register by ACN, so it is probably obtainable without an ABN. This is not confirmed.
  - **Recommendation:** register the ABN first. It is free at abr.gov.au, it is needed later for GST and payouts, and it removes the risk of a name or address mismatch. Use an organisation account, not a personal one: the listing then names EyeX and it avoids the testing gate below.
- **Closed testing:** personal accounts created after 13 Nov 2023 must run a closed test with "a minimum of 12 testers ... opted in continuously for at least 14 days" before production [4]. Google's page covers personal accounts only. A secondary source states organisation accounts are exempt [5]. Plan on the exemption, and budget 14 days in case it does not hold.
- **Target API:** "Starting August 31 2026: New apps and app updates must target Android 16 (API level 36) or higher" [7]. Check that the Bubblewrap template emits targetSdk ≥ 36, and raise it in `app/build.gradle` if not.
- **Digital Asset Links:** `/.well-known/assetlinks.json` on the PWA origin, relation `delegate_permission/common.handle_all_urls`, with `package_name` and `sha256_cert_fingerprints` [8][9].
  - Under Play App Signing, the **app signing key** fingerprint (Play Console > App integrity) is the one that matters for store installs. The upload key fingerprint matters only for sideloaded builds; list both [9].
  - If the fingerprint is wrong, the app shows a URL bar (Custom Tab mode) [9].
- **Webview and minimum-functionality policy:**
  - Spam policy bans apps that "provide a webview of a website without permission from the website owner" [10]. We own the site, and Digital Asset Links is the cryptographic proof.
  - "Limited Functionality" bans "static ... text only" apps [11]. Examlet is interactive (timed sittings, scoring, recording, offline practice), which passes.
  - Keep the app useful offline and never ship it while the site is a marketing page.
- **Data safety form:** required even for apps that collect nothing, and it needs a privacy-policy URL [12]. Data "only processed locally on the user's device and not sent off device" is not "collected" [12], so recordings and progress don't count.
- **Payments (future):**
  - Inside a Play app, digital access is normally sold through Play Billing. A TWA does this with the Digital Goods API [13].
  - The June 2026 billing-choice programme (alternative billing, external links, 10% fee on the first US$1M) covers the US, UK and EEA. Australia is not named [14].
  - While the alpha is free this is moot. Before any paid tier, the in-app pricing CTA needs a legal and commercial ADR.

## 3. Exam-day reminders with no server cron

Web Push is out: it needs a sender, and that means a Worker on a schedule, which the cost guard bans. Notification Triggers never shipped, and Periodic Background Sync is unreliable.

**On-device answer: the phone's own calendar does the reminding.**

1. The build emits a static `/cal/<exam-id>.ics` per sitting, from `content/site.json` exams and later the exam calendar. Each event has `VALARM` at -14d, -1d and 07:00 on the day, plus a study-plan event. It is served as free assets, works offline, and stores nothing.
2. "Add to calendar" opens a sheet with two choices: the `.ics` file (Samsung and other calendars), and a plain `https://calendar.google.com/calendar/render?action=TEMPLATE&...` link (Google Calendar). Both are links, not scripts.
3. Rejected for now: a native AlarmManager bridge in the TWA shell. It breaks Bubblewrap regeneration and needs POST_NOTIFICATIONS and SCHEDULE_EXACT_ALARM policy declarations. Revisit only if the review committee finds calendar opt-in too low.

## 4. Repo changes

**`src/manifest.webmanifest`** (copied by build; `<link rel="manifest">` added in `page()`):
- `id:"/"`, `start_url:"/"`, `scope:"/"`
- `name:"Examlet"`, `short_name:"Examlet"`, `lang:"en-AU"`, `dir:"ltr"`
- `display:"standalone"`, `orientation:"any"`
- `background_color`/`theme_color` from tokens (light `#f6f7f9`). Dark mode comes from the page `theme-color` metas.
- `categories:["education","medical"]`
- `description`: one line, ≤ 80 chars, no tagline.
- `icons`: 192 and 512 `any`, 512 `maskable` (glyph inside the central 80% circle), 96 `monochrome` (Android 13 themed icon).
- `shortcuts`: AKT, StAMPS, Practice, Check-in, each with a 96 px icon. Bubblewrap turns these into launcher long-press shortcuts.
- No `related_applications` (the web install stays independent).

**Icons:** PNGs committed under `src/icons/`. No rasteriser dependency (RB-4.1).
- Blocked on Jay's new logo: ship a neutral placeholder or wait, and the design committee decides.
- Play also needs a 512 icon and a 1024×500 feature graphic.

**Service worker `src/sw.js`** (built to `/sw.js`, version string = a hash of every file in `dist/` (HTML included) injected by build, so any deploy changes its bytes):
- *Install:* precache the app shell only: all HTML routes in `standards.json` pages, the hashed CSS, `/js/*`, `site.json`, `/offline` fallback. Do not precache every content file. With thousands of units the bank will not fit.
- *Fetch:*
  - `/api/*`: pass through, never cached. Auth state must never be stale.
  - `/css/*` and `/js/*`: cache-first (immutable, hashed).
  - `/data/*.json?v=`: cache-first per version, filled on first use. A per-exam "Save for offline" action caches that exam's data files. The default exams (AKT, KFP, StAMPS; small) are precached at install so a first launch offline works. On `activate`, copy saved exams' data into the new cache before evicting the old version.
  - Navigations: network-first with a 3 s timeout, then the cached page, then `/offline`.
- *Update:* new SW waits. The page shows one quiet line, "Updated. Reload", in the existing `aria-live` region, and it calls `skipWaiting` on tap. Otherwise the new SW activates on the next cold start. Never auto-reload mid-sitting.
- *Cost:* SW fetches hit the asset layer, which is free and never runs the Worker (`run_worker_first = ["/api/*"]` unchanged). The SW makes **fewer** requests than today and makes zero `/api` calls of its own. No background sync or periodic fetch.
- *Storage:* nothing new in localStorage. Recordings stay as in-memory Blobs (RB-0.5) and are never written to Cache Storage.

**Trusted Types gotcha:** `navigator.serviceWorker.register()` is a TrustedScriptURL sink. Under `require-trusted-types-for 'script'; trusted-types 'none'` a string URL throws. The fix:
- CSP: `trusted-types examlet-sw` (one named policy), and add `worker-src 'self'`.
- `src/js/sw-register.js`: `trustedTypes.createPolicy('examlet-sw', { createScriptURL: (u) => { if (u !== '/sw.js') throw new TypeError(); return u; } })`. Loaded on every page via `page()`.
- Keep `connect-src 'self'` and `script-src 'self'` exactly: cost-guard regexes depend on them.

**`src/_headers` additions:**
```
/sw.js
  Cache-Control: no-cache
  Service-Worker-Allowed: /
/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: public, max-age=3600
/.well-known/assetlinks.json
  Content-Type: application/json
  Cache-Control: public, max-age=3600
  Access-Control-Allow-Origin: *
/cal/*
  Content-Type: text/calendar; charset=utf-8
```

**`/.well-known/assetlinks.json`:**
- Source: `src/well-known/assetlinks.json`, which build copies to `dist/.well-known/`.
- Content: `com.examlet.app` with the Play signing and upload SHA-256 values. This is a public file; fingerprints are not secrets.
- After deploy, confirm the dot-folder is served: Workers assets can drop dotfiles, and `.assetsignore` must not list it.

**Install handling (no banners, per the minimal-text rule):**
- Capture `beforeinstallprompt`, then show a single "Install app" item inside the existing Menu only.
- Hide it when `matchMedia('(display-mode: standalone)')` matches, or when `document.referrer` starts with `android-app://com.examlet.app`. The TWA flag is stored in sessionStorage and also hides future purchase CTAs (see payments).

**`android/`:**
- `twa-manifest.json`:
  - Identity: `packageId:"com.examlet.app"` (permanent; Jay confirms), `host:"examlet.com"`, `name/launcherName:"Examlet"`, `startUrl:"/"`, `webManifestUrl:"https://examlet.com/manifest.webmanifest"`.
  - Appearance: `display:"standalone"`, `orientation:"default"`, `themeColor`, `navigationColor`, `backgroundColor`, `iconUrl`, `maskableIconUrl`, `monochromeIconUrl`, `splashScreenFadeOutDuration:300`.
  - Behaviour: `fallbackType:"customtabs"`, `enableNotifications:false`, `enableSiteSettingsShortcut:true`, `shortcuts` (mirrors the manifest), `features:{}`.
  - Release: `appVersionCode/Name`, `signingKey:{path:"../upload.jks",alias:"upload"}`, `fingerprints:[]`, `minSdkVersion:23`.
- The generated Gradle project is committed (`app/`, `build.gradle`, `settings.gradle`, `gradlew`, `gradle/wrapper/*`). Release signing reads `System.getenv()`.
- Bubblewrap runs only locally or by an agent, pinned, when `twa-manifest.json` changes (`bubblewrap update`). So CI and `package.json` gain no npm dependency.
- `upload.jks` is in `.gitignore`.

**`.github/workflows/android.yml`** (protected path, so an ADR is needed; free public-repo minutes; no `schedule:`):
- `pull_request` with `paths: android/**`: `assembleDebug` as a compile check.
- `workflow_dispatch` and `push: tags: ['android-v*']`:
  1. Checkout, `actions/setup-java` (temurin 17, gradle cache).
  2. Decode secret `ANDROID_UPLOAD_KEYSTORE_B64` to `upload.jks`.
  3. `./gradlew bundleRelease` with env `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
  4. `actions/upload-artifact` (AAB, 7-day retention).
  5. Delete the keystore with `if: always()`.
- Actions are pinned by SHA. Upload to Play is manual at first. Automating it later would need a Play API service account (free) and another ADR.

**Offline sign-in (part of P-A.2).** Today `getAuth()` in `src/js/auth.js` turns a failed `/api/auth/me` into
`auth.error`, and `practice.js` and `kfp.js` then show the sign-in gate, so cached questions would never load offline.
Fix: on a successful `/api/auth/me` with a user, store `examlet:v1:signed-in` (a flag and the date, no personal data);
clear it on logout or a signed-out answer. When `/api/auth/me` fails with a network error and the flag is set, treat the
user as signed in for practice and KFP from cached content (Shadow submissions still need the network and queue
nothing). With no flag, offline users get the free five and a "Sign in when you're back online" line. The gate is
a convenience, not a security boundary (the content is static), so this adds no risk.

**Playwright tests (`tests/e2e/pwa.spec.mjs`):**
1. The manifest parses. Required fields are present. Every icon URL returns 200 with matching `sizes`. There is a maskable and a monochrome icon.
2. On `/` and `/akt`, the SW registers and controls the page with **zero** `securitypolicyviolation` events and no console errors (Trusted Types).
3. Offline: sign in (stubbed `/api/auth/me`), load `/akt`, answer one item, `context.setOffline(true)`, reload. The question renders and progress persists. Offline `/stamps` timer works.
4. Offline with no signed-in flag shows the free five and the sign-in line, not a cached user. Assert that no Cache Storage entry matches `/api/`.
5. `/sw.js` has `Cache-Control: no-cache`. Its embedded version equals the page `data-version`.
6. `/.well-known/assetlinks.json` returns JSON with `package_name: com.examlet.app` and fingerprints matching `/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/`.
7. The install item is hidden when display-mode is standalone (emulated) and visible after a synthetic `beforeinstallprompt`.
8. `/cal/*.ics` parses: VEVENT and VALARM present, `DTSTART` matches `site.json`.
9. Every existing axe, overflow and tap-target test runs with the SW active.

`scripts/serve.mjs` must serve `dist/.well-known` (dot-folder) for tests 6 and 9.

## 5. Gaps to settle (flag to committee)

- **Account deletion:** Google sign-in creates no row (stateless cookie), so deletion = clear the session cookie and all `examlet:v1:` device data, plus removing any founding `members` row for that email.  Play requires an in-app and web deletion path for apps with account creation. We store `members.email`.
  - Option 1: a `/privacy#delete` email-request route.
  - Option 2: an anonymising `UPDATE` statement (needs an ADR; `DELETE` is cost-guard-banned).
- **Data safety answers:**
  - Email and name: collected for account management and founding updates; not shared; encrypted in transit.
  - Free-text error reports.
  - Anonymous counters.
  - Audio and progress: not collected (on-device only) [12].
  - No ads, no tracking.
- **Target audience:** 18+ for now. Secondary or primary exams later would trigger Families policy, which needs its own ADR.

## 6. PR order (small, each with CI)

1. `P-A.1` manifest, icons (placeholder), `<link rel=manifest>`, test 1.
2. `P-A.2` SW plus Trusted Types policy, CSP change, `/offline` page, `_headers`, tests 2 to 5 and 9.
3. `P-A.3` install item in Menu, test 7.
4. `P-A.4` `.ics` per sitting plus "Add to calendar", test 8.
5. `P-A.5` assetlinks (placeholder fingerprints), serve.mjs dotfolder, test 6.
6. `P-A.6` ADR plus `android/` Bubblewrap project plus `android.yml` (protected path).
7. `P-A.7` after first upload: real Play signing fingerprint in assetlinks.
8. `P-A.8` account-deletion path and privacy-page Android section.

## 7. Jay's manual steps

1. Register the ABN (free). Request a D-U-N-S for EyeX Pty Ltd via D&B's free route [3] (allow up to 30 days).
2. Create a Google payments profile as an organisation, matching the D-U-N-S name and address exactly.
3. **Approve and pay US$25** (one-off) for a Play Console organisation account [1][2]. Complete identity, phone, email and website verification.
4. Locally: `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000`. Store an offline backup, then add the 4 repo secrets.
5. Run the `android.yml` dispatch, download the AAB, create app `com.examlet.app`, opt into Play App Signing, upload to Internal testing.
6. Copy the app-signing SHA-256 into PR P-A.7. Deploy, then install from internal testing and confirm there is no URL bar.
7. Fill in the store listing (screenshots taken by Playwright at 412×915), privacy URL `https://examlet.com/privacy`, Data safety, content rating, target audience 18+, no ads.
8. Promote to production. If Google applies closed testing, run 12 testers for 14 days first [4].

## Sources
[1] https://support.google.com/googleplay/android-developer/answer/6112435?hl=en
[2] https://support.google.com/googleplay/android-developer/answer/13628312?hl=en
[3] https://support.google.com/googleplay/android-developer/answer/13634888?hl=en
[4] https://support.google.com/googleplay/android-developer/answer/14151465?hl=en
[5] https://dev.to/tizoc_araujo_3cd9fb67191f/google-play-personal-account-vs-organization-account-does-the-12-tester-rule-apply-to-you-242n
[6] https://developers.googleblog.com/en/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/
[7] https://developer.android.com/google/play/requirements/target-sdk
[8] https://developers.google.com/codelabs/pwa-in-play
[9] https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs
[10] https://support.google.com/googleplay/android-developer/answer/9899034?hl=en
[11] https://support.google.com/googleplay/android-developer/answer/9898783?hl=en
[12] https://support.google.com/googleplay/android-developer/answer/10787469?hl=en
[13] https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing
[14] https://android-developers.googleblog.com/2026/06/play-expanded-billing.html

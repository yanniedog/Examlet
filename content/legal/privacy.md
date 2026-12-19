# Examlet Privacy Policy (alpha)

Last updated: 19 December 2026

This policy explains how **[entity name]** (ABN [ABN to be inserted]), which runs Examlet at examlet.com, handles personal information during the free alpha. We have chosen to be bound by the Privacy Act 1988 (Cth) and the Australian Privacy Principles, even though, as a small business, we would not otherwise have to be.

## The short version

- Five preview questions on the home page need no sign-in. Full AKT practice and the Shadow Sitting use **Google sign-in** (server-side OAuth 2.0 with PKCE and a strictly necessary `HttpOnly` signed session cookie). No analytics, no advertising, no trackers and no third-party browser scripts.
- Your practice progress and any StAMPS recordings stay in your browser. We never receive them.
- The personal information we hold is from **founding members** (email address, the exam you are preparing for, whether you asked for a results-day reminder email, and whether you want product updates) and from people who choose to **support Examlet** through Stripe. We do not store Google sign-in details in our database.
- Everything else you send us is anonymous and stored as a score or as combined counts.
- We do not use AI to process any of your information, and we do not sell it.

## 1. What stays on your device

These are saved only in your browser's local storage, or kept in your browser's memory, on your own device:

- your practice answers, progress and accuracy band;
- your Shadow Sitting answers;
- StAMPS solo-mode recordings, which your browser makes only after you allow microphone access;
- small markers, such as whether you have already sent a check-in, so the site does not ask you twice.

We cannot see or recover any of this. Anyone using the same browser profile may be able to see it. Clearing your browser data deletes it. In StAMPS partner mode you use your own video call, so nothing passes through Examlet and your video provider's privacy policy applies. Do not mention real patients in a recording or session.

## 2. What we collect, and why

**Google sign-in.** When Google sign-in is enabled and you sign in for full AKT practice or the Shadow Sitting, Google shares your verified email address, Google account identifier and given name (or display name) with our server. We store those inside a signed `HttpOnly` session cookie in your browser for up to 60 days so you stay signed in. We do not write them to our database, and we do not link them to your anonymous Shadow Sitting score, check-in ratings, survey answers, outcome reports or error reports.

**Founding member sign-up.** We collect:

- your email address;
- the exam you are preparing for;
- your confirmation that you are 18 or over;
- whether you asked for a results-day reminder email (also never pre-ticked);
- whether you ticked the box for product updates (it is never pre-ticked); and
- when you joined, and the wording you agreed to.

We use this to hold your place, tell you how to claim it when paid plans start, send a results-day reminder email if you opted in, decide which exams to build next and, only if you opted in, send product updates.

**Anonymous contributions.** When you use these features we store no name, email or IP address, and nothing that links one contribution to another or to you:

- **Shadow Sitting:** your percentage score, which mock it was for, and when it was sent. We use it to show how scores are spread across Examlet users.
- **Pre-exam self-rating (12 to 14 January, RACGP AKT only):** before the sitting only, your 1–5 preparedness rating per published curriculum domain. Never asked after the exam. We add them to combined counts and do not keep your individual response.
- **Post-exam study survey (16 to 20 January, RACGP AKT only):** after the sitting, four dropdown answers about your study process only (weeks studied, mocks done, main resource and hours per week). There are no per-domain questions and no free text after the exam. These are added to combined counts only.
- **Outcome report (from 1 March):** pass, fail or prefer not to say, your optional RACGP score band if you choose to give it, and your frozen pre-exam readiness band. These are also added to combined counts only.
- **Survey:** your answer, added to combined counts.
- **Error reports:** the question's ID, the error category and your optional note of up to 280 characters. Do not include personal information or any exam content in the note. Notes that look like exam content are rejected automatically and not stored.

**Contributions through "Support Examlet".** The payment happens on a Stripe page. Stripe collects your payment details under its own privacy policy. Stripe shares with us your name, email address, the amount, the date, your country and limited card details (such as the last four digits). We use this only to keep financial records and handle refund requests. It is not linked to anything else you do on Examlet.

## 3. What we do not do

- **Cookies and tracking.** Examlet sets only two strictly necessary `HttpOnly` cookies when Google sign-in is enabled: `examlet_oauth` (10 minutes, for the sign-in handshake and CSRF/PKCE protection) and `examlet_session` (up to 60 days, HMAC-signed to keep you signed in). We set no analytics, advertising or cross-site tracking cookies and load no third-party browser scripts. Our host, Cloudflare, may set a strictly necessary security cookie to filter abusive traffic. It is not used to track you.
- **IP addresses.** Like any website, our host necessarily processes your IP address to deliver pages and block attacks. We do not store IP addresses with anything you send us, or in our database.
- **AI.** We do not use AI to process any information you give us.
- **Automated decisions.** We make no automated decisions that significantly affect you. The automatic check on error-report notes only stops a note being saved.
- **Selling or sharing for marketing.** We never sell or rent personal information, or give it to anyone for their marketing.
- **Colleges.** We do not give colleges or exam bodies information that identifies anyone. For anonymous features we have nothing that could identify you.

## 4. Who we share information with

- **Cloudflare, Inc.** hosts Examlet and our database (Cloudflare Workers and D1) and protects the site from attacks.
- **Google LLC** provides Google OAuth 2.0 sign-in when you choose to sign in. Google processes your sign-in under Google's own privacy policy.
- **Stripe** processes voluntary contributions.
- **Email service provider:** if we send product updates or the claim email, we will use an email service provider. We will name it in this policy before we send anything.
- **Others**, only where the law requires or authorises it (for example, a court order), to professional advisers bound by confidentiality, or to a buyer of the Examlet service, who must handle the information in line with this policy.

## 5. Overseas processing

We ask Cloudflare to store our database in the Oceania region. Cloudflare cannot promise that data never leaves Australia, and its global network may process information in other countries, including the United States. Google processes OAuth 2.0 sign-in requests in the United States and other countries where it operates. Stripe processes payments in Australia, the United States, Ireland and other countries where it operates. We take reasonable steps, through these providers' contractual data protection terms, to make sure they handle personal information consistently with the Australian Privacy Principles.

## 6. Emails

- We send no automatic emails during the alpha.
- When paid plans start, each founding member gets one factual service email explaining how to claim their place.
- Results-day reminder emails and product updates go only to founding members who opted in. Each update identifies us and has an unsubscribe link that works without logging in. We act on it straight away, and always within 5 working days.

## 7. How long we keep information

- **Founding-member details:** for as long as you remain a founding member. If you ask us to delete them, your founding membership ends.
- **Product-update and reminder consent records:** while we send you updates or reminders, then 3 years.
- **Contribution and refund records:** 5 years, as Australian tax law requires.
- **Error-report notes:** until the report is resolved, and never more than 12 months. Our public error log keeps our own summary, not your note.
- **Shadow Sitting scores and combined counts:** indefinitely. They contain no personal information.
- **Emails you send us:** as long as needed, and no more than 3 years.

## 8. Security

We use encryption in transit and at rest, multi-factor authentication and least-privilege access for administrators, and we keep as little data as possible. If a data breach is likely to cause serious harm, we will notify you and the Office of the Australian Information Commissioner (OAIC) as the Notifiable Data Breaches scheme requires.

## 9. Your rights

You can ask us for a copy of the personal information we hold about you, or ask us to correct or delete it, by emailing [hello@examlet.com](mailto:hello@examlet.com). There is no charge. We will reply within 30 days, and if we refuse we will explain why and how to complain. We cannot find, change or delete anonymous contributions, because nothing links them to you. You can delete what is on your device by clearing your browser data.

You can try five preview questions on the home page without signing in; full AKT practice and the Shadow Sitting require Google sign-in when enabled, and founding membership needs an email address. Signing out clears your session cookie immediately.

## 10. Children

Examlet is for adults. Founding members must confirm they are 18 or over. If we learn we hold a child's information, we will delete it.

## 11. Complaints

Email [hello@examlet.com](mailto:hello@examlet.com) with the subject "Privacy complaint". We will acknowledge it within 2 business days and respond within 30 days. If you are not satisfied, you can complain to the OAIC at [oaic.gov.au](https://www.oaic.gov.au) or on 1300 363 992.

## 12. Changes and contact

We will update this policy before our practices change, including before we add accounts, payments or any new service provider. If a change materially affects founding members, we will email them first.

**[entity name]**, ABN [ABN to be inserted], Hobart, Tasmania, Australia. Email: [hello@examlet.com](mailto:hello@examlet.com).

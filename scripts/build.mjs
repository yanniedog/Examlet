import { verifyExercise } from './exercise-review.mjs';
import { referenceURL } from '../src/js/reference.js';
// Build: src/pages + content -> dist/ (static assets, served by Cloudflare without running the Worker).
// Zero runtime cost: templating, markdown and validation all happen here.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectBank } from '../src/js/shadow-pool.js';
import { correctionProblems, editorialDate, publicCalendar, referenceProblems, sittingProblems } from './reference-check.mjs';
import { validateContent } from './content-check.mjs';
import { PLANNED_PRICES, INCUMBENTS } from '../src/economics/pricing.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const read = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const readJSON = (p) => JSON.parse(read(p));
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

const site = readJSON('content/site.json');
const items = readJSON('content/akt/items.json');
const kfp = readJSON('content/kfp/items.json');
const units = readJSON('content/akt/units.json');
const stamps = readJSON('content/stamps/scenarios.json');
const labs = readJSON('content/akt/lab-values.json');
const errata = readJSON('content/errata.json');
const guards = readJSON('content/legal/guards.json');

const problems = validateContent({ site, items, kfp, units, stamps, labs, errata });
const today = editorialDate();
problems.push(...sittingProblems(site, today));
problems.push(...referenceProblems([...items.items, ...kfp.items, ...stamps.scenarios]));
const scenarioCorrections = errata.scenarios === undefined ? [] : errata.scenarios;
problems.push(...correctionProblems(scenarioCorrections, new Set(stamps.scenarios.map(s => s.id))));
problems.push(...correctionProblems(errata.entries, new Set([...items.items, ...kfp.items].map(i => i.id))));
if (problems.length) {
  console.error('Content validation failed:\n- ' + problems.join('\n- '));
  process.exit(1);
}

rmSync(DIST, { recursive: true, force: true });
for (const d of ['', 'css', 'js', 'data']) mkdirSync(join(DIST, d), { recursive: true });

// CSS: one file, cache-busted by content hash.
const css = read('src/css/tokens.css') + '\n' + read('src/css/app.css');
const cssName = `app.${hash(css)}.css`;
writeFileSync(join(DIST, 'css', cssName), css);

// JS: ES modules copied as-is. Pages reference them with a content-hash query.
const jsFiles = readdirSync(join(ROOT, 'src/js')).filter((f) => f.endsWith('.js'));
const jsHash = hash(jsFiles.map((f) => read(`src/js/${f}`)).join('\n'));
for (const f of jsFiles) {
  const src = read(`src/js/${f}`).replace(/from '\.\/([\w-]+)\.js'/g, `from './$1.js?v=${jsHash}'`);
  writeFileSync(join(DIST, 'js', f), src);
}

// Data the browser needs. Item bank and scenarios are static and cached on device.
const publicSite = {
  name: site.name, origin: site.origin, founding_limit: site.founding_limit, ...publicCalendar(site, today),
  shadow: site.shadow, debrief: site.debrief, pledge_url: site.pledge_url,
};
const data = {
  'site.json': publicSite,
  'akt-items.json': items,
  'kfp-items.json': kfp,
  'akt-units.json': units,
  'stamps.json': stamps,
  'lab-values.json': labs,
  'guards.json': guards.debrief_item_detector,
};
for (const [name, value] of Object.entries(data)) writeFileSync(join(DIST, 'data', name), JSON.stringify(value));
const dataHash = hash(Object.values(data).map((v) => JSON.stringify(v)).join(''));

// The approved outlined artwork is shared by the header and the downloadable SVG.
for (const file of readdirSync(join(ROOT, 'src/brand'))) {
  if (file.endsWith('.svg')) writeFileSync(join(DIST, file), read(`src/brand/${file}`));
  else copyFileSync(join(ROOT, 'src/brand', file), join(DIST, file));
}
const LOGO = read('src/brand/examlet.svg')
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ');

const NAV = [
  ['akt', '/akt', 'AKT'],
  ['stamps', '/stamps', 'StAMPS'],
  ['shadow', '/shadow', 'Shadow Sitting'],
  ['checkin', '/checkin', 'Exam check-in'],
  ['pricing', '/pricing', 'Pricing'],
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function header(active, home) {
  const links = NAV.map(([id, href, label]) =>
    `<a href="${href}"${id === active ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const menu = NAV.map(([, href, label]) => `<a href="${href}">${label}</a>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap">
<a class="brand" href="/" aria-label="Examlet home"><span class="brand-art">${LOGO}</span><span class="badge-alpha">Alpha</span></a>
<nav class="nav" aria-label="Main">${links}${home ? '' : '<a class="btn btn-sm" href="/founding">Join free</a>'}<span class="auth-slot hidden" data-auth-nav></span></nav>
<details class="menu"><summary aria-label="Open menu">Menu</summary><nav class="menu-panel" aria-label="Mobile">${menu}${home ? '' : '<a href="/founding">Join free</a>'}<div class="auth-slot-menu hidden" data-auth-menu></div></nav></details>
</div></header>`;
}

function footer() {
  return `<footer class="site-footer"><div class="wrap">
<nav aria-label="Footer">
<a href="/subjects">Subjects</a><a href="/integrity">Exam integrity</a><a href="/terms">Terms of Use</a><a href="/privacy">Privacy Policy</a>
<a href="/errata">Errata</a><a href="/for-ai">AI builders</a><a href="mailto:${site.contact_email}?subject=Report%20a%20concern">Takedown</a>
</nav>
<p>Education only, not medical advice. Not affiliated with RACGP/ACRRM.</p>
<p>EyeX Pty Ltd · ACN 669 458 306. ABN ${esc(site.abn)}. <a href="mailto:${site.contact_email}">${site.contact_email}</a>.</p>
</div></footer>`;
}

function page({ meta, body, path }) {
  const canonical = site.origin + (path === '/index' ? '/' : path);
  const scriptNames = [...new Set(['auth', ...(meta.scripts || [])])];
  const scripts = scriptNames.map((s) => `<script type="module" src="/js/${s}.js?v=${jsHash}"></script>`).join('');
  return `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
${meta.indexable === false ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">`}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f6f7f9">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0e15">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Examlet">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site.origin}/social.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Examlet">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="/site.webmanifest">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="mask-icon" href="/pinned-tab.svg" color="#033928">
<link rel="icon" href="/favicon.ico" sizes="any">
<meta name="data-version" content="${dataHash}">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml" media="(prefers-color-scheme: light)">
<link rel="icon" href="/favicon-dark.svg" type="image/svg+xml" media="(prefers-color-scheme: dark)">
<link rel="stylesheet" href="/css/${cssName}">
${scripts}
</head>
<body data-page="${esc(meta.id)}">
${header(meta.nav, meta.id === 'index')}
<main id="main" tabindex="-1">
${body}
</main>
${footer()}
</body>
</html>
`;
}

// Tiny markdown for legal pages: headings, paragraphs, bullets, bold, italics, links.
function md(src) {
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:]|$)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/|mailto:)[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/(^|\s)(hello@examlet\.com)/g, '$1<a href="mailto:$2">$2</a>');
  const out = [];
  let list = null;
  const flush = () => { if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; } };
  for (const raw of src.replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    const block = raw.trim();
    if (!block || block === '---') { flush(); continue; }
    const lines = block.split('\n');
    if (lines.every((l) => /^\s*- /.test(l))) {
      list = list || [];
      for (const l of lines) list.push(`<li>${inline(l.replace(/^\s*- /, ''))}</li>`);
      continue;
    }
    flush();
    const h = block.match(/^(#{1,3}) (.+)$/);
    if (h && lines.length === 1) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
    out.push(`<p>${inline(lines.join(' '))}</p>`);
  }
  flush();
  return out.join('\n');
}

const fill = (s) => s
  .replaceAll('[entity name]', site.entity_name)
  .replaceAll('[ABN to be inserted]', site.abn);

const sitemap = [];
const pagesDir = join(ROOT, 'src/pages');
const pricingRows = PLANNED_PRICES.map((p) =>
  `<div class="card"><p class="card-kicker">${esc(p.label)}</p><p class="price"><span data-price-tier="${p.id}">AU$${p.price_aud}</span></p><p class="muted">${esc(p.period)}, including GST. Planned, not charged during alpha.</p></div>`).join('');
const incumbentRows = INCUMBENTS.map((c) =>
  `<tr><td>${esc(c.name)}</td><td data-incumbent="${esc(c.id)}">AU$${c.price_aud_low}${c.price_aud_high !== c.price_aud_low ? `–${c.price_aud_high}` : ''}</td><td>${esc(c.basis)}</td><td>${esc(c.checked)}</td></tr>`).join('');

// Static fallback shows the minimum practice bank. The hub refreshes at page load.
const practice = selectBank(items, site.shadow, false, Date.parse(site.shadow.opens));
const unitCounts = units.units.map((u) => [u.id, u.label, practice.items.filter((i) => i.unit_id === u.id).length]);
const coverage = `<table class="table"><caption class="sr-only">Questions per curriculum area</caption><thead><tr><th scope="col">Curriculum area</th><th scope="col">Questions</th></tr></thead><tbody>${
  unitCounts.map(([id, l, n]) => `<tr><td>${esc(l)}</td><td data-unit-count="${esc(id)}">${n}</td></tr>`).join('')}</tbody></table>`;
const corrections = [...errata.entries, ...scenarioCorrections];
const errataList = corrections.length
  ? `<table class="table"><thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col">What changed</th></tr></thead><tbody>${
    corrections.map((e) => `<tr><td>${esc(e.date)}</td><td>${esc(e.item_id)}</td><td>${esc(e.change)}</td></tr>`).join('')}</tbody></table>`
  : '<p class="note">No corrections published yet. When a reported error is confirmed, the fix is listed here with the date.</p>';

// Separate, static learning exercises. No account, GP progress or score submission.
const exerciseReviews = readJSON('content/exercise-reviews.json');
const subjects = readdirSync(join(ROOT, 'content/practice')).filter(f => f.endsWith('.json'))
  .flatMap(f => readJSON('content/practice/' + f));
const slugs = new Set();
const links = [];
for (const subject of subjects) {
  const { slug, title, description, questions } = subject;
  if (!/^[a-z]+(-[a-z]+)*$/.test(slug) || slugs.has(slug) || !title || !description || !questions?.length)
    throw new Error('Invalid or duplicate subject ' + slug);
  slugs.add(slug);
  for (const item of questions) verifyExercise(slug, item, exerciseReviews);
  const path = '/' + slug + '-practice';
  const meta = { title: 'Free ' + title + ' practice | Examlet', description: 'Try ' + questions.length + ' original ' + title + ' questions with instant feedback and worked explanations. Practise free without an account.', scripts: ['drill'] };
  const cards = questions.map(({ stem, passage, options, answer, explanation, source }, i) => {
    if (!stem || !explanation || !source?.title || !referenceURL(source.url) ||
        !Array.isArray(options) || options.length !== (passage ? 3 : 4) || !options.every(x => typeof x === 'string' && x.trim()) ||
        new Set(options).size !== options.length || !Number.isInteger(answer) || answer < 0 || answer >= options.length)
      throw new Error('Invalid question ' + slug + ' ' + i);
    return `<article class="card stack" data-answer="${answer}" data-source="${esc(source.title)}" data-url="${esc(source.url)}" data-why="${esc(explanation)}">
      <h2 tabindex="-1">Question ${i + 1}</h2>${passage ? '<p>' + esc(passage) + '</p>' : ''}
      <p class="lead"><strong>${esc(stem)}</strong></p><div class="stack">${options.map(o => '<button class="btn btn-ghost drill-option" type="button">' + esc(o) + '</button>').join('')}</div></article>`;
  });
  const body = `<div class="wrap stack"><a href="/subjects">All subjects</a><header><p class="eyebrow">Free practice · ${cards.length} questions</p>
    <h1>${esc(title)} practice</h1><p>${esc(description)}</p></header>
    <noscript>Enable JavaScript to check your answers.</noscript><div class="stack" data-drill><template>${cards.join('')}</template></div>
    <p class="muted small">Independent exercises for learning only. No affiliation with exam providers. Answers stay on this page.</p></div>`;
  writeFileSync(join(DIST, path.slice(1) + '.html'), page({ meta, body, path }));
  sitemap.push(path);
  links.push(`<article class="card"><p class="eyebrow">${cards.length} questions</p><h2><a href="${path}">${esc(title)}</a></h2><p>${esc(description)}</p></article>`);
}

for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const text = readFileSync(join(pagesDir, file), 'utf8');
  const m = text.match(/^<!--meta\s*([\s\S]*?)-->\s*/);
  if (!m) throw new Error(`${file}: missing <!--meta --> header`);
  const meta = JSON.parse(m[1]);
  meta.id = file.replace(/\.html$/, '');
  let body = text.slice(m[0].length)
    .replaceAll('{{subject_cards}}', links.join(''))
    .replaceAll('{{founding_limit}}', String(site.founding_limit))
    .replaceAll('{{pricing_cards}}', pricingRows)
    .replaceAll('{{incumbent_rows}}', incumbentRows)
    .replaceAll('{{contact_email}}', site.contact_email)
    .replaceAll('{{coverage}}', coverage)
    .replaceAll('{{errata_list}}', errataList)
    .replaceAll('{{item_count}}', String(practice.items.length))
    .replaceAll('{{kfp_count}}', String(kfp.items.length))
    .replaceAll('{{scenario_count}}', String(stamps.scenarios.length))
    .replaceAll('{{circuit_count}}', String(stamps.circuits.length))
    .replaceAll('{{pledge}}', site.pledge_url ? `<a class="btn btn-ghost" data-intent="support" href="${esc(site.pledge_url)}" rel="noopener">Support Examlet</a>` : '');
  if (meta.markdown) body = `<article class="prose narrow">${md(fill(read(meta.markdown)))}</article>`;
  const path = meta.id === 'index' ? '/index' : `/${meta.id}`;
  writeFileSync(join(DIST, `${meta.id}.html`), page({ meta, body, path }));
  if (meta.indexable !== false) sitemap.push(meta.id === 'index' ? '/' : path);
}

writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.sort().map((p) => `  <url><loc>${site.origin}${p}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${site.origin}/sitemap.xml\n`);
copyFileSync(join(ROOT, 'src/_headers'), join(DIST, '_headers'));
console.log(`Built ${sitemap.length} indexable pages, ${items.items.length} AKT items, ${kfp.items.length} KFP cases, ${stamps.scenarios.length} StAMPS scenarios -> dist/`);

// Build: src/pages + content -> dist/ (static assets, served by Cloudflare without running the Worker).
// Zero runtime cost: templating, markdown and validation all happen here.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContent } from './content-check.mjs';
import { calendarProblems } from './calendar-check.mjs';
import { PLANNED_PRICES, INCUMBENTS } from '../src/economics/pricing.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const pagesDir = join(ROOT, 'src/pages');
const read = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const readJSON = (p) => JSON.parse(read(p));
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

const site = readJSON('content/site.json');
const programGuides = readJSON('content/program-guides.json').programs;
const usedRoutes = new Set([
  'api', 'css', 'data', 'js',
  ...readdirSync(pagesDir).filter((file) => file.endsWith('.html')).map((file) => file.slice(0, -5)),
]);
function claimSlug(slug, used, label) {
  if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || used.has(slug)) {
    throw new Error(`Invalid or duplicate ${label}: ${slug}`);
  }
  used.add(slug);
}
for (const guide of programGuides) {
  claimSlug(guide.id, usedRoutes, 'program route');
  const usedAnchors = new Set(['main', 'guide-title', 'step-title', 'resources-title']);
  for (const stage of guide.stages) claimSlug(stage.id, usedAnchors, 'program stage');
}

const items = readJSON('content/akt/items.json');
const kfp = readJSON('content/kfp/items.json');
const units = readJSON('content/akt/units.json');
const stamps = readJSON('content/stamps/scenarios.json');
const labs = readJSON('content/akt/lab-values.json');
const errata = readJSON('content/errata.json');
const guards = readJSON('content/legal/guards.json');

const problems = validateContent({ site, items, kfp, units, stamps, labs, errata });
problems.push(...calendarProblems(site));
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
  name: site.name, origin: site.origin, founding_limit: site.founding_limit, exams: site.exams,
  kfp_sitting: site.kfp_sitting,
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
  copyFileSync(join(ROOT, 'src/brand', file), join(DIST, file));
}
const LOGO = read('src/brand/examlet.svg')
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ');

const NAV = [
  ['akt', '/akt', 'AKT'],
  ['kfp', '/kfp', 'KFP'],
  ['stamps', '/stamps', 'StAMPS'],
  ...programGuides.map(({ id, name }) => [id, `/${id}`, name]),
  ['shadow', '/shadow', 'Shadow Sitting'],
  ['checkin', '/checkin', 'Exam check-in'],
  ['pricing', '/pricing', 'Pricing'],
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function externalGuideUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Guide resources require HTTPS without credentials');
  }
  return esc(url.href);
}

const guideLinks = programGuides.map(({ id, name, summary }) =>
  `<a href="/${id}"><strong>${esc(name)}</strong><span>${esc(summary)}</span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/></svg></a>`).join('');

function guideBody(guide) {
  const cards = guide.stages.map(({ id, name, focus, outline, samples, plan }) => `<section class="card" id="${id}">
<h3>${esc(name)}</h3>
<p class="card-kicker">${esc(focus)}</p>
<p>${esc(plan)}</p>
<ul>
<li><a href="${externalGuideUrl(outline)}">Official ${esc(name)} content outline</a></li>
<li><a href="${externalGuideUrl(samples)}">${esc(name)} sample questions and format</a></li>
</ul>
</section>`).join('');
  return `<div class="wrap stack">
<section aria-labelledby="guide-title">
<p class="card-kicker">${esc(guide.region)} · ${esc(guide.discipline)}</p>
<h1 id="guide-title">${esc(guide.name)} study guide</h1>
<p>Use the official blueprint to plan your study and choose what to practise next.</p>
</section>
<section aria-labelledby="step-title">
<h2 id="step-title">${esc(guide.stagesTitle)}</h2>
<nav aria-labelledby="step-title"><ul>${guide.stages.map(({ id, name }) => `<li><a href="#${id}">${esc(name)}</a></li>`).join('')}</ul></nav>
<div class="grid">${cards}</div>
</section>
<section aria-labelledby="resources-title">
<h2 id="resources-title">Official resources</h2>
<ul>${guide.resources.map(({ label, url }) => `<li><a href="${externalGuideUrl(url)}">${esc(label)}</a></li>`).join('')}</ul>
${guide.notes.map((note) => `<p class="muted">${esc(note)}</p>`).join('')}
</section>
</div>`;
}

function header(active) {
  const links = NAV.map(([id, href, label]) =>
    `<a href="${href}"${id === active ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap">
<a class="brand" href="/" aria-label="Examlet home"><span class="brand-art">${LOGO}</span><span class="badge-alpha">Alpha</span></a>
<nav class="nav" aria-label="Main">${links}<span class="auth-slot" data-auth-nav><a class="btn btn-sm" href="/founding">Join free</a></span></nav>
<details class="menu"><summary aria-label="Open menu">Menu</summary><nav class="menu-panel" aria-label="Mobile">${links}<div class="auth-slot-menu" data-auth-menu><a href="/founding">Join free</a></div></nav></details>
</div></header>`;
}

function footer() {
  return `<footer class="site-footer"><div class="wrap">
<nav aria-label="Footer">
<a href="/integrity">Exam integrity</a><a href="/terms">Terms of Use</a><a href="/privacy">Privacy Policy</a>
<a href="/errata">Error log</a><a href="/for-ai">For AI builders</a><a href="mailto:${site.contact_email}?subject=Report%20a%20concern">Report a concern or takedown</a>
</nav>
<p>Examlet is an independent study tool, not affiliated with RACGP, ACRRM or any college, and no college has reviewed or approved it. Every practice question is original. We never collect exam questions, cases or answers. Education only, not medical advice.</p>
<p>Operated by ${esc(site.entity_name)} (ACN ${esc(site.acn)}) from Tasmania, Australia. ABN ${esc(site.abn)}. Contact <a href="mailto:${site.contact_email}">${site.contact_email}</a>.</p>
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
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#492311">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#492311">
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
<link rel="mask-icon" href="/pinned-tab.svg" color="#FF781F">
<link rel="icon" href="/favicon.ico" sizes="any">
<meta name="data-version" content="${dataHash}">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml" media="(prefers-color-scheme: light)">
<link rel="icon" href="/favicon-dark.svg" type="image/svg+xml" media="(prefers-color-scheme: dark)">
<link rel="stylesheet" href="/css/${cssName}">
${scripts}
</head>
<body data-page="${esc(meta.id)}">
${header(meta.nav)}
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
  .replaceAll('ABN [ABN to be inserted]', `ACN ${site.acn}, ABN ${site.abn}`)
  .replaceAll('[ABN to be inserted]', site.abn);

const sitemap = [];
const account = read('src/account.html');
const pricingRows = PLANNED_PRICES.map((p) =>
  `<div class="card"><p class="card-kicker">${esc(p.label)}</p><p class="price"><span data-price-tier="${p.id}">AU$${p.price_aud}</span></p><p class="muted">${esc(p.period)}, including GST. Planned, not charged during alpha.</p></div>`).join('');
const incumbentRows = INCUMBENTS.map((c) =>
  `<tr><td>${esc(c.name)}</td><td data-incumbent="${esc(c.id)}">AU$${c.price_aud_low}${c.price_aud_high !== c.price_aud_low ? `–${c.price_aud_high}` : ''}</td><td>${esc(c.basis)}</td><td>${esc(c.checked)}</td></tr>`).join('');

const unitCounts = units.units.map((u) => [u.label, items.items.filter((i) => i.unit_id === u.id).length]);
const coverage = `<table class="table"><caption class="sr-only">Questions per curriculum area</caption><thead><tr><th scope="col">Curriculum area</th><th scope="col">Questions</th></tr></thead><tbody>${
  unitCounts.map(([l, n]) => `<tr><td>${esc(l)}</td><td>${n}</td></tr>`).join('')}</tbody></table>`;
const errataList = errata.entries.length
  ? `<table class="table"><thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col">What changed</th></tr></thead><tbody>${
    errata.entries.map((e) => `<tr><td>${esc(e.date)}</td><td>${esc(e.item_id)}</td><td>${esc(e.change)}</td></tr>`).join('')}</tbody></table>`
  : '<p class="note">No corrections published yet. When a reported error is confirmed, the fix is listed here with the date.</p>';

for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const text = readFileSync(join(pagesDir, file), 'utf8');
  const m = text.match(/^<!--meta\s*([\s\S]*?)-->\s*/);
  if (!m) throw new Error(`${file}: missing <!--meta --> header`);
  const meta = JSON.parse(m[1]);
  meta.id = file.replace(/\.html$/, '');
  let body = text.slice(m[0].length)
    .replaceAll('{{account}}', account)
    .replaceAll('{{founding_limit}}', String(site.founding_limit))
    .replaceAll('{{pricing_cards}}', pricingRows)
    .replaceAll('{{incumbent_rows}}', incumbentRows)
    .replaceAll('{{contact_email}}', site.contact_email)
    .replaceAll('{{coverage}}', coverage)
    .replaceAll('{{program_guides}}', guideLinks)
    .replaceAll('{{errata_list}}', errataList)
    .replaceAll('{{item_count}}', String(items.items.length))
    .replaceAll('{{kfp_count}}', String(kfp.items.length))
    .replaceAll('{{scenario_count}}', String(stamps.scenarios.length))
    .replaceAll('{{circuit_count}}', String(stamps.circuits.length))
    .replaceAll('{{pledge}}', site.pledge_url ? `<a class="btn btn-ghost" data-intent="support" href="${esc(site.pledge_url)}" rel="noopener">Support Examlet</a>` : '');
  if (meta.markdown) body = `<article class="prose narrow">${md(fill(read(meta.markdown)))}</article>`;
  const path = meta.id === 'index' ? '/index' : `/${meta.id}`;
  writeFileSync(join(DIST, `${meta.id}.html`), page({ meta, body, path }));
  if (meta.indexable !== false) sitemap.push(meta.id === 'index' ? '/' : path);
}

for (const guide of programGuides) {
  const { id, name, description } = guide;
  const path = `/${id}`;
  const meta = { id, nav: id, title: `${name} study guide | Examlet`, description };
  writeFileSync(join(DIST, `${id}.html`), page({ meta, path, body: guideBody(guide) }));
  sitemap.push(path);
}

writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.sort().map((p) => `  <url><loc>${site.origin}${p}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${site.origin}/sitemap.xml\n`);
copyFileSync(join(ROOT, 'src/_headers'), join(DIST, '_headers'));
console.log(`Built ${sitemap.length} indexable pages, ${items.items.length} AKT items, ${kfp.items.length} KFP cases, ${stamps.scenarios.length} StAMPS scenarios -> dist/`);

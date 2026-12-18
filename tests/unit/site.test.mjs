// Checks on the built site (run after `npm run build`): legal copy, SEO basics, CSS discipline, safe DOM code, byte budgets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read, readJSON, standards, distPages, htmlText, jsStrings } from '../helpers.mjs';

const guards = readJSON('content/legal/guards.json');
const pages = Object.fromEntries(distPages().map((f) => [f === 'index.html' ? '/' : `/${f.replace(/\.html$/, '')}`, read(`dist/${f}`)]));
const jsDir = join(ROOT, 'src/js');
const js = Object.fromEntries(readdirSync(jsDir).map((f) => [f, read(`src/js/${f}`)]));
const uiCopy = jsStrings(Object.values(js).join('\n'));

test('every page in standards.json is built', () => {
  for (const p of standards.pages) assert.ok(pages[p], `missing ${p}`);
});

test('no banned phrases in any page or UI string', () => {
  const corpus = { ...Object.fromEntries(Object.entries(pages).map(([p, h]) => [p, htmlText(h)])), 'src/js': uiCopy };
  for (const [where, text] of Object.entries(corpus)) {
    for (const b of guards.banned_phrases) {
      const m = text.match(new RegExp(b.pattern, 'i'));
      assert.equal(m, null, `${where}: "${m && m[0]}" is banned. ${b.why}`);
    }
  }
});

test('required legal copy is present', () => {
  for (const [page, rules] of Object.entries(standards.copy_rules)) {
    const targets = page === '*' ? Object.keys(pages).filter((p) => p !== '/404') : [page];
    for (const p of targets) {
      const text = htmlText(pages[p]) + (page === '*' ? '' : ` ${uiCopy}`);
      for (const set of rules) for (const r of guards.required_by_page[set]) {
        assert.match(text, new RegExp(r.pattern, 'i'), `${p} (${set}) needs: ${r.why}`);
      }
    }
  }
});

test('titles, descriptions and canonicals are unique and well formed', () => {
  const s = standards.seo;
  const seen = { title: new Set(), desc: new Set() };
  for (const [p, html] of Object.entries(pages)) {
    if (p === '/404') continue;
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(title.includes('Examlet') && title.length >= s.title_min && title.length <= s.title_max, `${p} title "${title}" (${title.length})`);
    assert.ok(desc.length >= s.description_min && desc.length <= s.description_max, `${p} description length ${desc.length}`);
    assert.ok(!seen.title.has(title) && !seen.desc.has(desc), `${p}: duplicate title or description`);
    seen.title.add(title); seen.desc.add(desc);
    const canon = html.match(/<link rel="canonical" href="([^"]+)"/);
    if (!/noindex/.test(html)) assert.equal(canon && canon[1], `https://examlet.com${p === '/' ? '/' : p}`, `${p} canonical`);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1"/);
    assert.match(html, /<html lang="en-AU"/);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${p}: exactly one h1`);
  }
});

test('CSS: colours only from tokens, no id selectors', () => {
  const app = read('src/css/app.css');
  assert.doesNotMatch(app.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/, 'raw colour in app.css; add a token');
  assert.doesNotMatch(app, /(^|[\s,}])#[a-zA-Z][\w-]*\s*[{,:.[]/m, 'id selector in app.css');
});

test('browser code never writes HTML strings', () => {
  for (const [f, src] of Object.entries(js)) {
    assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, `${f}: unsafe DOM API`);
  }
});

test('no "readiness" copy claims to predict a pass', () => {
  assert.doesNotMatch(uiCopy, /\bpredict(s|ed|ion)?\b[^.]{0,40}\bpass/i);
});

test('byte budgets (gzip)', () => {
  const b = standards.bytes_gzip_max;
  const gz = (p) => gzipSync(read(p), { level: 9 }).length;
  for (const f of distPages()) assert.ok(gz(`dist/${f}`) <= b.html, `${f} html too large`);
  const css = readdirSync(join(ROOT, 'dist/css'));
  for (const f of css) assert.ok(gz(`dist/css/${f}`) <= b.css, `${f} css too large`);
  const allJs = readdirSync(join(ROOT, 'dist/js')).reduce((t, f) => t + gz(`dist/js/${f}`), 0);
  assert.ok(allJs <= b.js_per_page, `all JS together is ${allJs} bytes gzip`);
  assert.ok(gz('dist/data/akt-items.json') <= b.data_items);
});

test('robots and sitemap', () => {
  const robots = read('dist/robots.txt');
  assert.match(robots, /Disallow: \/api\//);
  const sitemap = read('dist/sitemap.xml');
  for (const p of standards.pages.filter((x) => !/noindex/.test(pages[x]))) assert.ok(sitemap.includes(`https://examlet.com${p === '/' ? '/' : p}<`), `sitemap lacks ${p}`);
  assert.doesNotMatch(read('dist/_headers'), /unsafe-inline|unsafe-eval/);
});

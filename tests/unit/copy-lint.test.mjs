// Anti-slop copy lint (RULEBOOK RB-2.2 to RB-2.4): banned marketing words, emoji, exclamation marks in headings and buttons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read, readJSON, distPages, htmlText, jsStrings } from '../helpers.mjs';

const lint = readJSON('content/legal/copy-lint.json');
const pages = Object.fromEntries(distPages().map((f) => [f, read(`dist/${f}`)]));
const ui = jsStrings(readdirSync(join(ROOT, 'src/js')).map((f) => read(`src/js/${f}`)).join('\n'));
const emoji = /\p{Extended_Pictographic}/u;

test('no slop words in pages or UI strings', () => {
  for (const [where, text] of [...Object.entries(pages).map(([f, h]) => [f, htmlText(h)]), ['src/js', ui]]) {
    for (const p of lint.slop) {
      const m = text.match(new RegExp(p, 'i'));
      assert.equal(m, null, `${where}: "${m && m[0]}" reads as marketing slop (RB-2.2)`);
    }
  }
});

test('no emoji in pages, UI strings or content', () => {
  const corpus = { ...Object.fromEntries(Object.entries(pages).map(([f, h]) => [f, htmlText(h)])), 'src/js': ui };
  for (const f of ['content/akt/items.json', 'content/kfp/items.json', 'content/stamps/scenarios.json', 'content/site.json']) corpus[f] = read(f);
  for (const [where, text] of Object.entries(corpus)) {
    const m = text.match(emoji);
    assert.equal(m, null, `${where}: emoji "${m && m[0]}" (RB-2.3)`);
  }
});

test('no exclamation marks in headings or buttons', () => {
  for (const [f, h] of Object.entries(pages)) {
    for (const m of h.matchAll(/<(h[1-6]|button)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      assert.doesNotMatch(m[2].replace(/<[^>]+>/g, ''), /!/, `${f}: "${m[2].trim()}" (RB-2.4)`);
    }
  }
});

test('no promises of peer comparison or routine calibration reports before validation', () => {
  for (const [file, copy] of [...Object.entries(pages), ['src/js', ui]]) {
    const text = copy.replace(/\s+/g, ' ');
    assert.doesNotMatch(text, /see how you compare|compare your score with other|comparisons appear once|you scored higher than|after each sitting[,]? we publish/i, file);
  }
});

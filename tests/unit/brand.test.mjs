import test from 'node:test';
import assert from 'node:assert/strict';
import { read, readJSON, distPages } from '../helpers.mjs';

test('shared home link uses the approved artwork and static metadata on every page', () => {
  const logo = read('dist/examlet.svg').split('viewBox=')[1];
  assert.ok(logo && logo.includes('<path'));
  for (const file of distPages()) {
    const page = read('dist/' + file);
    assert.ok(page.includes(logo), file);
    assert.match(page, /aria-label="Examlet home"><svg aria-hidden="true"/);
    assert.match(page, /property="og:image" content="https:\/\/examlet\.com\/social\.png"/);
    assert.ok(page.includes('href="/site.webmanifest"'));
  }
  for (const icon of readJSON('dist/site.webmanifest').icons) {
    assert.ok(read('dist/' + icon.src).length > 0);
  }
});

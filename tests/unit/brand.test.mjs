import { createHash } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { read, readJSON, distPages } from '../helpers.mjs';

test('shared home link uses the approved artwork and static metadata on every page', () => {
  const approved = '796d910234097f8b313a833aa4957958eea652e7bb373cbad82f974396e4a297';
  assert.equal(createHash('sha256').update(read('dist/examlet.svg').replace(/\r\n/g, '\n')).digest('hex'), approved);
  const logo = read('dist/examlet.svg').split('viewBox=')[1];
  assert.ok(logo && logo.includes('<path'));
  for (const file of distPages()) {
    const page = read('dist/' + file);
    assert.ok(page.includes(logo), file);
    assert.match(page, /aria-label="Examlet home"><span class="brand-art"><svg aria-hidden="true"/);
    const head = page.split('<head>')[1].split('</head>')[0];
    assert.ok(head.includes('<meta property="og:image" content="https://examlet.com/social.png">'));
    assert.ok(head.includes('<link rel="manifest" href="/site.webmanifest">'));
    assert.ok(head.includes('href="/favicon-dark.svg"'));
  }
  for (const icon of readJSON('dist/site.webmanifest').icons) {
    assert.ok(read('dist/' + icon.src).length > 0);
  }
});

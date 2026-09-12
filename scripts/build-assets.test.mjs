import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, access, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

test('rebuilding removes obsolete assets without touching persistent state', async () => {
  const source = fileURLToPath(new URL('../', import.meta.url));
  const base = resolve(tmpdir());
  const fixture = await mkdtemp(resolve(base, 'examlet-assets-'));
  try {
    await cp(source, fixture, { recursive: true, filter: path => {
      const relative = path.slice(source.length).replaceAll('\\', '/');
      return !/^(node_modules|\.git|\.wrangler|\.assets-build)(\/|$)/.test(relative);
    } });
    const run = () => execFileSync(process.execPath, ['scripts/build-assets.mjs'], { cwd: fixture, windowsHide: true });
    run();
    const stale = resolve(fixture, '.assets-build/css/removed.css');
    const state = resolve(fixture, '.wrangler/state/sentinel');
    await writeFile(stale, 'obsolete');
    await mkdir(dirname(state), { recursive: true });
    await writeFile(state, 'database state');
    await writeFile(resolve(fixture, 'css/private.env'), 'must not publish');
    run();
    await assert.rejects(access(stale), { code: 'ENOENT' });
    await assert.rejects(access(resolve(fixture, '.assets-build/css/private.env')), { code: 'ENOENT' });
    assert.equal(await readFile(state, 'utf8'), 'database state');
    assert.equal(await readFile(resolve(fixture, '.assets-build/index.html'), 'utf8'), await readFile(resolve(fixture, 'index.html'), 'utf8'));
  } finally {
    if (!fixture.startsWith(base + sep + 'examlet-assets-')) throw new Error('Unsafe fixture cleanup');
    await rm(fixture, { recursive: true, force: true });
  }
});

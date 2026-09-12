import { copyFile, mkdir, lstat, readdir, rm } from 'node:fs/promises';
import { resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const output = resolve(fileURLToPath(root), '.assets-build');
// Validate the exact generated directory before recursive removal. Never follow
// a substituted link into another directory or touch persistent database state.
if (dirname(output) !== resolve(fileURLToPath(root))) throw new Error('Invalid asset output path');
const previous = await lstat(output).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (previous?.isSymbolicLink()) throw new Error('Asset output must not be a symbolic link');
await mkdir(output, { recursive: true });
// Keep the root directory: Wrangler can hold it open on Windows during dev.
for (const name of await readdir(output)) {
  const target = resolve(output, name);
  if (!target.startsWith(output + sep)) throw new Error('Invalid stale asset path');
  await rm(target, { recursive: true, force: true });
}
// Only public application files are copied. Configuration, secrets, source
// workers, local database state and logs never enter the asset directory.
for (const name of ['browse.html', 'copyright.html', 'guidelines.html',
  'index.html', 'login.html', 'privacy.html', 'profile.html', 'question.html',
  'submit.html', 'terms.html', 'logo.png', 'css/style.css', 'js/app.js']) {
  const destination = resolve(output, name);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(new URL(name, root), destination);
}
console.log(`Public assets prepared in ${output}`);

import { copyFile, mkdir, cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('../.assets-build/', import.meta.url);
await mkdir(output, { recursive: true });
// Only public application files are copied. Configuration, secrets, source
// workers, local database state and logs never enter the asset directory.
for (const name of ['browse.html', 'copyright.html', 'guidelines.html',
  'index.html', 'login.html', 'privacy.html', 'profile.html', 'question.html',
  'submit.html', 'terms.html', 'logo.png']) {
  await copyFile(new URL(name, root), new URL(name, output));
}
for (const name of ['css', 'js']) {
  await cp(new URL(name, root), new URL(name, output), { recursive: true });
}
console.log(`Public assets prepared in ${fileURLToPath(output)}`);

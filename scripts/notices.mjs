// Tworzy THIRD_PARTY_NOTICES.txt: teksty licencji bibliotek, które trafiają do programu (wymóg licencji MIT).
// Uruchamiane przed budowaniem instalatora. Electron dokłada własne pliki LICENSE i LICENSES.chromium.html.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const RUNTIME = ['react', 'react-dom', 'scheduler', 'zustand', 'dockview', 'dockview-core', 'driver.js'];

const parts = [
  'Słuchaj Bażancie — third-party notices / informacje o licencjach bibliotek',
  '',
  'This program includes the following open-source libraries. / Program zawiera poniższe biblioteki open source.',
  'Electron and Chromium licences are in LICENSE.electron.txt and LICENSES.chromium.html next to the program.',
  '',
];
for (const name of RUNTIME) {
  const dir = path.join(root, 'node_modules', name);
  const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
  const text = file ? readFileSync(path.join(dir, file), 'utf8').trim() : `License: ${pkg.license}`;
  parts.push('='.repeat(78), `${pkg.name} ${pkg.version} — ${pkg.license}`, '='.repeat(78), text, '');
}
if (!existsSync(path.join(root, 'assets'))) throw new Error('brak folderu assets');
writeFileSync(path.join(root, 'assets', 'THIRD_PARTY_NOTICES.txt'), parts.join('\n'));
console.log('THIRD_PARTY_NOTICES.txt: ' + RUNTIME.length + ' bibliotek');

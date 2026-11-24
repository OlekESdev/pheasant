// Tworzy THIRD_PARTY_LICENSES.md: lista wszystkich zainstalowanych bibliotek i ich licencji.
// Dozwolone: MIT, Apache-2.0, BSD, ISC. Wyjątki zatwierdzone przez użytkownika są w license-exceptions.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const ALLOWED = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC']);
const exceptionsFile = path.join(root, 'license-exceptions.json');
const exceptions = existsSync(exceptionsFile) ? JSON.parse(readFileSync(exceptionsFile, 'utf8')) : { approved: [] };
const approved = new Map(exceptions.approved.map((e) => [e.package, e]));

function licenseOf(pkg) {
  if (typeof pkg.license === 'string') return pkg.license;
  if (pkg.license && typeof pkg.license.type === 'string') return pkg.license.type;
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => l.type ?? l).join(' OR ');
  return 'BRAK';
}

/** Sprawdza wyrażenie SPDX, np. "(MIT OR Apache-2.0)". */
function isAllowed(expr) {
  const clean = expr.replace(/[()]/g, ' ').trim();
  if (/\sOR\s/i.test(clean)) return clean.split(/\s+OR\s+/i).some((p) => isAllowed(p));
  if (/\sAND\s/i.test(clean)) return clean.split(/\s+AND\s+/i).every((p) => isAllowed(p));
  return ALLOWED.has(clean);
}

const found = new Map();
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('@')) {
      walk(full);
      continue;
    }
    const pj = path.join(full, 'package.json');
    if (existsSync(pj)) {
      const pkg = JSON.parse(readFileSync(pj, 'utf8'));
      if (pkg.name && pkg.version) {
        found.set(`${pkg.name}@${pkg.version}`, { name: pkg.name, version: pkg.version, license: licenseOf(pkg) });
      }
    }
    walk(path.join(full, 'node_modules'));
  }
}
walk(path.join(root, 'node_modules'));

const rootPkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const prodDirect = new Set(Object.keys(rootPkg.dependencies ?? {}));

const rows = [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
const bad = [];
const excepted = [];
for (const r of rows) {
  if (isAllowed(r.license)) r.status = 'OK';
  else if (approved.has(r.name) && approved.get(r.name).license === r.license) {
    r.status = 'wyjątek zatwierdzony';
    excepted.push(r);
  } else {
    r.status = 'WYMAGA DECYZJI';
    bad.push(r);
  }
}

const clean = bad.length === 0;
const lines = [
  '# Licencje bibliotek (THIRD_PARTY_LICENSES)',
  '',
  `Wygenerowano automatycznie: ${new Date().toISOString().slice(0, 19).replace('T', ' ')}. Nie edytuj ręcznie.`,
  '',
  `**Wynik: ${clean ? 'CZYSTY' : 'WYMAGA DECYZJI'}.** Bibliotek: ${rows.length}; poza listą dozwolonych: ${bad.length}; zatwierdzone wyjątki: ${excepted.length}.`,
  '',
  'Dozwolone licencje: MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC.',
  '',
];
if (bad.length) {
  lines.push('## Do decyzji', '', ...bad.map((r) => `- ${r.name}@${r.version}: ${r.license}`), '');
}
if (excepted.length) {
  lines.push(
    '## Zatwierdzone wyjątki',
    '',
    ...excepted.map((r) => `- ${r.name}@${r.version}: ${r.license}. ${approved.get(r.name).reason}`),
    '',
  );
}
lines.push('## Wszystkie biblioteki', '', '| Biblioteka | Wersja | Licencja | W programie | Status |', '| --- | --- | --- | --- | --- |');
for (const r of rows) {
  lines.push(`| ${r.name} | ${r.version} | ${r.license} | ${prodDirect.has(r.name) ? 'tak' : 'narzędzie'} | ${r.status} |`);
}
lines.push('');
writeFileSync(path.join(root, 'THIRD_PARTY_LICENSES.md'), lines.join('\n'));
console.log(`Licencje: ${clean ? 'CZYSTE' : 'WYMAGAJĄ DECYZJI'} (${rows.length} bibliotek, ${bad.length} do decyzji)`);
process.exitCode = clean ? 0 : 1;

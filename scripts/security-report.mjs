// Tworzy SECURITY_REPORT.md: audyt podatności, podpisy paczek i kontrola ustawień bezpieczeństwa.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const isWin = process.platform === 'win32';

function npm(args) {
  // Na Windows npm to plik .cmd, więc uruchamiamy go przez powłokę jednym poleceniem (argumenty są stałe).
  const r = isWin
    ? spawnSync(`npm ${args.join(' ')}`, { cwd: root, encoding: 'utf8', shell: true })
    : spawnSync('npm', args, { cwd: root, encoding: 'utf8' });
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim(), stdout: r.stdout ?? '' };
}

// 1. Podatności
const audit = npm(['audit', '--json']);
let vulns = null;
try {
  vulns = JSON.parse(audit.stdout).metadata.vulnerabilities;
} catch {
  vulns = null;
}
const vulnTotal = vulns ? vulns.total : -1;

// 2. Podpisy i atestacje paczek z rejestru npm
const sig = npm(['audit', 'signatures']);
const sigOk = sig.code === 0 && !/invalid|missing/i.test(sig.out.replace(/0 packages? (have|has) (invalid|missing)[^\n]*/gi, ''));

// 3. Kontrola konfiguracji w kodzie
const read = (p) => readFileSync(path.join(root, p), 'utf8');
const readOptional = (p) => {
  try {
    return read(p);
  } catch {
    return '';
  }
};
const npmrc = readOptional('.npmrc');
const installBat = readOptional('install.bat');
const security = read('electron/security.ts');
const main = read('electron/main.ts');
const html = read('index.html');
const pkg = JSON.parse(read('package.json'));
const exact = (v) => /^\d+\.\d+\.\d+$/.test(v);

const checks = [
  [
    'Skrypty instalacyjne bibliotek wyłączone',
    /ignore-scripts\s*=\s*true/.test(npmrc) ||
      (/npm_config_ignore_scripts=true/i.test(installBat) && /npm ci[^\r\n]*--ignore-scripts/.test(installBat)),
  ],
  ['Wszystkie wersje przypięte dokładnie', Object.values({ ...pkg.dependencies, ...pkg.devDependencies }).every(exact)],
  ['contextIsolation: true', /contextIsolation:\s*true/.test(security)],
  ['nodeIntegration: false', /nodeIntegration:\s*false/.test(security)],
  ['sandbox: true', /sandbox:\s*true/.test(security) && /app\.enableSandbox\(\)/.test(main)],
  ['webSecurity: true', /webSecurity:\s*true/.test(security)],
  ['Blokada sieci w procesie głównym', /onBeforeRequest/.test(main) && /isAllowedUrl/.test(main)],
  ['Zakaz nowych okien i nawigacji', /setWindowOpenHandler/.test(main) && /will-navigate/.test(main)],
  ['Uprawnienia odrzucane (wyjątek: sam mikrofon dla własnego okna)', /setPermissionRequestHandler/.test(main) && /isAllowedMediaRequest/.test(main)],
  ['Restrykcyjne CSP', /Content-Security-Policy/.test(html) && /default-src 'none'/.test(html) && !/unsafe-eval/.test(html)],
  ['Brak auto-aktualizacji i telemetrii', !/autoUpdater|crashReporter/.test(main)],
];
const checksOk = checks.every(([, ok]) => ok);
const clean = vulnTotal === 0 && sigOk && checksOk;

const yes = (b) => (b ? '✅' : '❌');
const lines = [
  '# Raport bezpieczeństwa (SECURITY_REPORT)',
  '',
  `Wygenerowano automatycznie: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} · Node ${process.version} · ${process.platform}. Nie edytuj ręcznie.`,
  '',
  `**Wynik: ${clean ? 'CZYSTY' : 'WYMAGA UWAGI'}.**`,
  '',
  '## 1. Podatności (npm audit)',
  '',
  vulns
    ? `${yes(vulnTotal === 0)} Znalezione podatności: ${vulnTotal} (krytyczne ${vulns.critical}, wysokie ${vulns.high}, średnie ${vulns.moderate}, niskie ${vulns.low}).`
    : '❌ Nie udało się odczytać wyniku audytu.',
  '',
  '## 2. Podpisy paczek (npm audit signatures)',
  '',
  `${yes(sigOk)} ${sigOk ? 'Podpisy paczek z rejestru npm są poprawne.' : 'Problem z podpisami, szczegóły poniżej.'}`,
  '',
  '```text',
  sig.out || '(brak wyniku)',
  '```',
  '',
  '## 3. Ustawienia bezpieczeństwa programu',
  '',
  ...checks.map(([name, ok]) => `- ${yes(ok)} ${name}`),
  '',
];
writeFileSync(path.join(root, 'SECURITY_REPORT.md'), lines.join('\n'));
console.log(`Bezpieczeństwo: ${clean ? 'CZYSTE' : 'WYMAGA UWAGI'} (podatności: ${vulnTotal}, podpisy: ${sigOk ? 'OK' : 'problem'}, ustawienia: ${checksOk ? 'OK' : 'problem'})`);
process.exitCode = clean ? 0 : 1;

// Sprawia, że samo uruchomienie electron.exe (np. z ikonki przypiętej do paska zadań) otwiera Słuchaj Bażancie,
// a nie puste okno „Electron”. Electron najpierw szuka aplikacji w resources/app — kładziemy tam mały plik startowy.
// Wywoływane przez start.bat i install.bat; bezpieczne do wielokrotnego uruchamiania.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const dist = path.join(root, 'node_modules', 'electron', 'dist');
if (!fs.existsSync(dist)) process.exit(0);
const appDir = path.join(dist, 'resources', 'app');
fs.mkdirSync(appDir, { recursive: true });

// Ta sama nazwa co w package.json — od niej zależy folder z ustawieniami i nagraniami (nic się nie „zgubi”).
const manifest = JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, private: true, main: 'index.js' }, null, 2) + '\n';
const index =
  "// Plik startowy: ładuje właściwy program z folderu projektu.\n" +
  "require(require('path').join(__dirname, '..', '..', '..', '..', '..', 'dist-electron', 'main.js'));\n";
const write = (file, text) => {
  const p = path.join(appDir, file);
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) fs.writeFileSync(p, text);
};
write('package.json', manifest);
write('index.js', index);

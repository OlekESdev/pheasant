import { app, BrowserWindow, Menu, session } from 'electron';
import path from 'node:path';
import { registerIpc } from './ipc';
import { isAllowedUrl, SECURE_WEB_PREFERENCES } from './security';

// Każdy proces renderujący w piaskownicy.
app.enableSandbox();
// Brak sprawdzania aktualizacji, raportów i innych usług sieciowych Chromium.
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-domain-reliability');
app.commandLine.appendSwitch('no-pings');

// Tylko jedno okno programu naraz.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;

function hardenSession(): void {
  const ses = session.defaultSession;

  // Program jest w pełni offline: każde żądanie spoza dysku jest anulowane.
  ses.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedUrl(details.url) });
  });

  // Żadnych uprawnień (kamera, mikrofon, powiadomienia, lokalizacja...).
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);
  ses.setDevicePermissionHandler(() => false);

  // Słownik pisowni Chromium pobiera pliki z internetu; program go nie potrzebuje.
  ses.setSpellCheckerEnabled(false);
  ses.setSpellCheckerDictionaryDownloadURL('file:///__offline__/');
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Słuchaj Bażancie',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    backgroundColor: '#0e0f11',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      ...SECURE_WEB_PREFERENCES,
      preload: path.join(__dirname, 'preload.js'),
      // Dźwięk startuje bez czekania na kliknięcie, a zegar nie zwalnia, gdy okno jest w tle.
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false,
    },
  });

  const wc = mainWindow.webContents;

  // Zakaz otwierania nowych okien i przechodzenia na inne strony.
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (event) => event.preventDefault());
  wc.on('will-redirect', (event) => event.preventDefault());
  wc.on('will-attach-webview', (event) => event.preventDefault());

  mainWindow.once('ready-to-show', () => {
    mainWindow?.maximize();
    mainWindow?.show();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// Nigdy nie otwieraj linków zewnętrznych automatycznie.
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  hardenSession();
  registerIpc();
  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});

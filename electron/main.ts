import { app, BrowserWindow, Menu, session } from 'electron';
import path from 'node:path';
import { resolveUserData } from './folders';
import { registerIpc } from './ipc';
import { isAllowedMediaCheck, isAllowedMediaRequest, isAllowedUrl, SECURE_WEB_PREFERENCES } from './security';

// Każdy proces renderujący w piaskownicy.
app.enableSandbox();
// Dane okna (układ, autozapis, język): stary folder „Słuchaj Bażancie”, jeśli istnieje, inaczej „Pheasant”.
app.setPath('userData', resolveUserData(app.getPath('appData')));
// Własna tożsamość na pasku zadań Windows: ikona i grupowanie okna jako „Pheasant”, a nie „Electron”.
// Identyfikator zostaje stary, żeby przypięte skróty dalej działały.
const APP_ID = 'pl.sluchajbazancie.app';
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);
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

  // Żadnych uprawnień (kamera, powiadomienia, lokalizacja...) poza mikrofonem dla Voice Studio — tylko dźwięk, tylko własne okno.
  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    const types = 'mediaTypes' in details ? (details.mediaTypes as string[] | undefined) : undefined;
    callback(wc === mainWindow?.webContents && isAllowedMediaRequest(permission, details.requestingUrl ?? '', types));
  });
  ses.setPermissionCheckHandler((wc, permission, origin, details) => wc === mainWindow?.webContents && isAllowedMediaCheck(permission, origin, (details as { mediaType?: string }).mediaType));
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
    title: 'Pheasant',
    icon: path.join(__dirname, '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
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

  if (process.platform === 'win32' && !app.isPackaged) {
    // Wersja z instalatora ma własny skrót i ikonę (ustawia je instalator).
    // Gdy ktoś przypnie okno do paska zadań: ikona bażanta i uruchamianie przez start.vbs (bez czarnego okna).
    const root = path.join(__dirname, '..');
    mainWindow.setAppDetails({
      appId: APP_ID,
      appIconPath: path.join(root, 'assets', 'icon.ico'),
      appIconIndex: 0,
      relaunchCommand: `"${path.join(process.env['WINDIR'] ?? 'C:\\Windows', 'System32', 'wscript.exe')}" "${path.join(root, 'start.vbs')}"`,
      relaunchDisplayName: 'Pheasant',
    });
  }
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

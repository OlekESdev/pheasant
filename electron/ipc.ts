// Jedyne miejsce, w którym okno programu dostaje dostęp do dysku: kilka wąskich kanałów IPC.
// Okno nigdy nie podaje pełnych ścieżek — tylko nazwy projektów; pliki eksportu wybiera użytkownik w oknie systemowym.
import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  addCc0,
  duplicateProject,
  freeName,
  isSettingsKey,
  listJson,
  listProjects,
  listTrashedProjects,
  loadProject,
  MAX_EXPORT_BYTES,
  missingSamples,
  projectExists,
  readCc0,
  readJson,
  readRegistry,
  renameProject,
  restoreProject,
  safeName,
  saveProject,
  trashProject,
  writeJson,
  type SampleFile,
} from './storage';


/** Język okna (ustawiony w programie) — do tytułów okien zapisu. */
async function isEnglish(win: BrowserWindow): Promise<boolean> {
  try {
    return (await win.webContents.executeJavaScript("localStorage.getItem('sb.lang')", false)) === 'en';
  } catch {
    return false;
  }
}

export function appFolders() {
  const base = path.join(app.getPath('documents'), 'Słuchaj Bażancie');
  return {
    projects: path.join(base, 'Projekty'),
    deletedProjects: path.join(base, 'Usunięte projekty'),
    exports: path.join(base, 'Eksport'),
    themes: path.join(base, 'Motywy'),
    settings: path.join(base, 'Ustawienia'),
    library: path.join(base, 'Biblioteka'),
  };
}

/** Pliki zapisane w tej sesji (tylko je wolno pokazać w Eksploratorze). */
const written = new Set<string>();

function trusted(e: IpcMainInvokeEvent): boolean {
  const url = e.senderFrame?.url ?? '';
  const win = BrowserWindow.fromWebContents(e.sender);
  return !!win && e.senderFrame === e.sender.mainFrame && url.startsWith('file://');
}

function handle<A extends unknown[], R>(channel: string, fn: (e: IpcMainInvokeEvent, ...args: A) => R | Promise<R>): void {
  ipcMain.handle(channel, async (e, ...args) => {
    if (!trusted(e)) throw new Error('odmowa');
    return fn(e, ...(args as A));
  });
}

function toBytes(v: unknown): Uint8Array {
  if (v instanceof Uint8Array) return v;
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  throw new Error('złe dane');
}

function toSamples(v: unknown): SampleFile[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 500).map((s: { id?: unknown; name?: unknown; bytes?: unknown }) => ({ id: String(s.id), name: String(s.name ?? ''), bytes: toBytes(s.bytes) }));
}

export function registerIpc(): void {
  const dirs = appFolders();
  fs.mkdirSync(dirs.projects, { recursive: true });

  handle('project:list', () => listProjects(dirs.projects));
  handle('project:exists', (_e, name: unknown) => projectExists(dirs.projects, safeName(name)));
  handle('project:freeName', (_e, base: unknown) => freeName(dirs.projects, safeName(base, 'Beat')));
  handle('project:missingSamples', (_e, name: unknown, ids: unknown) => missingSamples(dirs.projects, safeName(name), Array.isArray(ids) ? ids : []));
  handle('project:save', (_e, name: unknown, json: unknown, samples: unknown) => saveProject(dirs.projects, safeName(name), String(json), toSamples(samples)));
  handle('project:load', (_e, name: unknown) => loadProject(dirs.projects, safeName(name)));
  handle('project:rename', (_e, from: unknown, to: unknown) => renameProject(dirs.projects, safeName(from), safeName(to)));
  handle('project:duplicate', (_e, name: unknown) => duplicateProject(dirs.projects, safeName(name)));
  handle('project:trash', (_e, name: unknown) => trashProject(dirs.projects, dirs.deletedProjects, safeName(name)));
  handle('project:listTrash', () => listTrashedProjects(dirs.deletedProjects));
  handle('project:restore', (_e, id: unknown) => restoreProject(dirs.projects, dirs.deletedProjects, String(id)));
  handle('project:showFolder', () => {
    void shell.openPath(dirs.projects);
  });

  handle('export:wav', async (e, suggested: unknown, data: unknown) => {
    const bytes = toBytes(data);
    if (bytes.byteLength > MAX_EXPORT_BYTES) throw new Error('za duży plik');
    fs.mkdirSync(dirs.exports, { recursive: true });
    const win = BrowserWindow.fromWebContents(e.sender)!;
    const en = await isEnglish(win);
    const res = await dialog.showSaveDialog(win, {
      title: en ? 'Save WAV file' : 'Zapisz plik WAV',
      defaultPath: path.join(dirs.exports, `${safeName(suggested, 'beat')}.wav`),
      filters: [{ name: en ? 'WAV file' : 'Plik WAV', extensions: ['wav'] }],
      properties: ['showOverwriteConfirmation'],
    });
    if (res.canceled || !res.filePath) return null;
    const file = res.filePath.toLowerCase().endsWith('.wav') ? res.filePath : `${res.filePath}.wav`;
    fs.writeFileSync(file, bytes);
    written.add(file);
    return file;
  });

  /** Voice Studio: zapis wokalu jako WAV albo OGG (Opus). */
  handle('export:audio', async (e, suggested: unknown, data: unknown, ext: unknown) => {
    if (ext !== 'wav' && ext !== 'ogg') throw new Error('zły format');
    const bytes = toBytes(data);
    if (bytes.byteLength > MAX_EXPORT_BYTES) throw new Error('za duży plik');
    fs.mkdirSync(dirs.exports, { recursive: true });
    const win = BrowserWindow.fromWebContents(e.sender)!;
    const en = await isEnglish(win);
    const label = ext === 'wav' ? (en ? 'WAV file' : 'Plik WAV') : en ? 'OGG file (Opus)' : 'Plik OGG (Opus)';
    const res = await dialog.showSaveDialog(win, {
      title: `${en ? 'Save' : 'Zapisz'} ${label}`,
      defaultPath: path.join(dirs.exports, `${safeName(suggested, 'wokal')}.${ext}`),
      filters: [{ name: label, extensions: [ext] }],
      properties: ['showOverwriteConfirmation'],
    });
    if (res.canceled || !res.filePath) return null;
    const file = res.filePath.toLowerCase().endsWith(`.${ext}`) ? res.filePath : `${res.filePath}.${ext}`;
    fs.writeFileSync(file, bytes);
    written.add(file);
    return file;
  });

  /** Stemy: użytkownik wybiera folder, w nim powstaje podfolder z plikami. */
  handle('export:pickFolder', async (e) => {
    fs.mkdirSync(dirs.exports, { recursive: true });
    const win = BrowserWindow.fromWebContents(e.sender)!;
    const en = await isEnglish(win);
    const res = await dialog.showOpenDialog(win, { title: en ? 'Choose a folder for stems' : 'Wybierz folder na stemy', defaultPath: dirs.exports, properties: ['openDirectory', 'createDirectory'] });
    if (res.canceled || !res.filePaths[0]) return null;
    const token = res.filePaths[0];
    pickedFolders.add(token);
    return token;
  });

  handle('export:stem', (_e, folder: unknown, sub: unknown, fileName: unknown, data: unknown) => {
    if (typeof folder !== 'string' || !pickedFolders.has(folder)) throw new Error('folder nie został wybrany');
    const bytes = toBytes(data);
    if (bytes.byteLength > MAX_EXPORT_BYTES) throw new Error('za duży plik');
    const dir = path.join(folder, safeName(sub, 'stemy'));
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${safeName(fileName, 'stem')}.wav`);
    fs.writeFileSync(file, bytes);
    written.add(file);
    written.add(dir);
    return file;
  });

  // Motywy: pliki JSON w Dokumenty\Słuchaj Bażancie\Motywy, obserwowane — ręczna zmiana pliku od razu trafia do programu.
  fs.mkdirSync(dirs.themes, { recursive: true });
  handle('theme:list', () => listJson(dirs.themes));
  handle('theme:save', (_e, name: unknown, text: unknown) => writeJson(dirs.themes, safeName(name, 'motyw'), String(text)));
  handle('theme:showFolder', () => {
    void shell.openPath(dirs.themes);
  });
  watchThemes(dirs.themes);

  handle('app:reload', (e) => {
    e.sender.reload();
  });
  handle('settings:read', (_e, key: unknown) => (isSettingsKey(key) ? readJson(dirs.settings, key) : null));
  handle('settings:write', (_e, key: unknown, text: unknown) => {
    if (!isSettingsKey(key)) throw new Error('nieznane ustawienie');
    writeJson(dirs.settings, key, String(text));
  });

  // Biblioteka CC0
  handle('library:list', () => readRegistry(dirs.library));
  handle('library:add', (_e, meta: unknown, data: unknown) => {
    fs.mkdirSync(dirs.library, { recursive: true });
    return addCc0(dirs.library, typeof meta === 'object' && meta !== null ? (meta as Record<string, unknown>) : {}, toBytes(data));
  });
  handle('library:read', (_e, id: unknown) => readCc0(dirs.library, id));
  handle('library:showFolder', () => {
    fs.mkdirSync(dirs.library, { recursive: true });
    void shell.openPath(dirs.library);
  });

  handle('shell:showItem', (_e, file: unknown) => {
    if (typeof file === 'string' && written.has(file)) shell.showItemInFolder(file);
  });
}

const pickedFolders = new Set<string>();

let watchTimer: ReturnType<typeof setTimeout> | null = null;
function watchThemes(dir: string): void {
  try {
    fs.watch(dir, { persistent: false }, (_type, file) => {
      if (file && !String(file).toLowerCase().endsWith('.json')) return;
      if (watchTimer) clearTimeout(watchTimer);
      watchTimer = setTimeout(() => {
        for (const w of BrowserWindow.getAllWindows()) w.webContents.send('theme:changed');
      }, 200);
    });
  } catch {
    // obserwowanie folderu niedostępne — motywy wczytają się przy następnym starcie
  }
}

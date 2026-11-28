import { contextBridge, ipcRenderer } from 'electron';

// Wąskie, typowane API dla okna programu. Okno nie dostaje dostępu do Node ani do dowolnych plików:
// tylko zapis/odczyt projektów po nazwie (w Dokumenty\Słuchaj Bażancie\Projekty) i eksport WAV przez okno systemowe.

export interface ProjectInfo {
  name: string;
  modified: number;
  bpm?: number;
  key?: { root: number; mode: string };
  bars?: number;
  sounds?: number;
  vocal?: boolean;
}
export interface DeletedProject {
  id: string;
  name: string;
  deleted: number;
}
export interface SampleFile {
  id: string;
  name: string;
  bytes: Uint8Array;
}

export interface Cc0Entry {
  id: string;
  name: string;
  file: string;
  sha256: string;
  source: string;
  author: string;
  license: 'CC0-1.0';
  added: string;
  category: string;
  tags: string[];
}
export interface Cc0Meta {
  name: string;
  ext: string;
  source: string;
  author: string;
  category: string;
  tags: string[];
}

const invoke = <T>(channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args) as Promise<T>;

const api = Object.freeze({
  apiVersion: 4 as const,
  platform: process.platform,
  projects: Object.freeze({
    list: () => invoke<ProjectInfo[]>('project:list'),
    exists: (name: string) => invoke<boolean>('project:exists', name),
    freeName: (base: string) => invoke<string>('project:freeName', base),
    missingSamples: (name: string, ids: string[]) => invoke<string[]>('project:missingSamples', name, ids),
    save: (name: string, json: string, samples: SampleFile[]) => invoke<{ name: string; changed: boolean }>('project:save', name, json, samples),
    load: (name: string) => invoke<{ name: string; json: string; samples: SampleFile[] }>('project:load', name),
    showFolder: () => invoke<void>('project:showFolder'),
    rename: (from: string, to: string) => invoke<string>('project:rename', from, to),
    duplicate: (name: string) => invoke<string>('project:duplicate', name),
    trash: (name: string) => invoke<DeletedProject>('project:trash', name),
    listTrash: () => invoke<DeletedProject[]>('project:listTrash'),
    restore: (id: string) => invoke<string>('project:restore', id),
  }),
  themes: Object.freeze({
    list: () => invoke<{ file: string; text: string }[]>('theme:list'),
    save: (name: string, text: string) => invoke<string>('theme:save', name, text),
    showFolder: () => invoke<void>('theme:showFolder'),
    /** Wywołuje `cb`, gdy plik w folderze motywów się zmieni. Zwraca funkcję wyłączającą. */
    onChanged: (cb: () => void) => {
      const listener = () => cb();
      ipcRenderer.on('theme:changed', listener);
      return () => {
        ipcRenderer.removeListener('theme:changed', listener);
      };
    },
  }),
  library: Object.freeze({
    list: () => invoke<Cc0Entry[]>('library:list'),
    add: (meta: Cc0Meta, bytes: ArrayBuffer) => invoke<{ entry: Cc0Entry; duplicate: boolean }>('library:add', meta, bytes),
    read: (id: string) => invoke<Uint8Array | null>('library:read', id),
    showFolder: () => invoke<void>('library:showFolder'),
  }),
  settings: Object.freeze({
    read: (key: 'skroty' | 'ustawienia') => invoke<string | null>('settings:read', key),
    write: (key: 'skroty' | 'ustawienia', text: string) => invoke<void>('settings:write', key, text),
    /** Przeładowanie okna (np. po zmianie języka) — robi to główny proces, bo nawigacja ze strony jest zablokowana. */
    reload: () => invoke<void>('app:reload'),
  }),
  exports: Object.freeze({
    saveWav: (suggested: string, bytes: ArrayBuffer) => invoke<string | null>('export:wav', suggested, bytes),
    saveAudio: (suggested: string, bytes: ArrayBuffer, ext: 'wav' | 'ogg') => invoke<string | null>('export:audio', suggested, bytes, ext),
    pickFolder: () => invoke<string | null>('export:pickFolder'),
    saveStem: (folder: string, sub: string, fileName: string, bytes: ArrayBuffer) => invoke<string>('export:stem', folder, sub, fileName, bytes),
    showItem: (file: string) => invoke<void>('shell:showItem', file),
  }),
});

export type BeatMakerApi = typeof api;

contextBridge.exposeInMainWorld('beatmaker', api);

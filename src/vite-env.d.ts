/// <reference types="vite/client" />

interface SbProjectInfo {
  name: string;
  modified: number;
  bpm?: number;
  key?: { root: number; mode: string };
  bars?: number;
  sounds?: number;
  vocal?: boolean;
}
interface SbDeletedProject {
  id: string;
  name: string;
  deleted: number;
}
interface SbSampleFile {
  id: string;
  name: string;
  bytes: Uint8Array;
}

/** API udostępniane przez preload (electron/preload.ts). */
interface BeatMakerApi {
  readonly apiVersion: 4;
  readonly platform: string;
  readonly projects: {
    list(): Promise<SbProjectInfo[]>;
    exists(name: string): Promise<boolean>;
    freeName(base: string): Promise<string>;
    missingSamples(name: string, ids: string[]): Promise<string[]>;
    save(name: string, json: string, samples: SbSampleFile[]): Promise<{ name: string; changed: boolean }>;
    load(name: string): Promise<{ name: string; json: string; samples: SbSampleFile[] }>;
    showFolder(): Promise<void>;
    rename(from: string, to: string): Promise<string>;
    duplicate(name: string): Promise<string>;
    trash(name: string): Promise<SbDeletedProject>;
    listTrash(): Promise<SbDeletedProject[]>;
    restore(id: string): Promise<string>;
  };
  readonly themes: {
    list(): Promise<{ file: string; text: string }[]>;
    save(name: string, text: string): Promise<string>;
    showFolder(): Promise<void>;
    onChanged(cb: () => void): () => void;
  };
  readonly library: {
    list(): Promise<SbCc0Entry[]>;
    add(meta: { name: string; ext: string; source: string; author: string; category: string; tags: string[] }, bytes: ArrayBuffer): Promise<{ entry: SbCc0Entry; duplicate: boolean }>;
    read(id: string): Promise<Uint8Array | null>;
    showFolder(): Promise<void>;
  };
  readonly settings: {
    read(key: 'skroty' | 'ustawienia'): Promise<string | null>;
    write(key: 'skroty' | 'ustawienia', text: string): Promise<void>;
    reload(): Promise<void>;
  };
  readonly exports: {
    saveWav(suggested: string, bytes: ArrayBuffer): Promise<string | null>;
    saveAudio(suggested: string, bytes: ArrayBuffer, ext: 'wav' | 'ogg'): Promise<string | null>;
    pickFolder(): Promise<string | null>;
    saveStem(folder: string, sub: string, fileName: string, bytes: ArrayBuffer): Promise<string>;
    showItem(file: string): Promise<void>;
  };
}

interface SbCc0Entry {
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

interface Window {
  beatmaker?: BeatMakerApi;
}

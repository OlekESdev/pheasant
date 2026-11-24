/// <reference types="vite/client" />

interface SbProjectInfo {
  name: string;
  modified: number;
}
interface SbSampleFile {
  id: string;
  name: string;
  bytes: Uint8Array;
}

/** API udostępniane przez preload (electron/preload.ts). */
interface BeatMakerApi {
  readonly apiVersion: 2;
  readonly platform: string;
  readonly projects: {
    list(): Promise<SbProjectInfo[]>;
    exists(name: string): Promise<boolean>;
    freeName(base: string): Promise<string>;
    missingSamples(name: string, ids: string[]): Promise<string[]>;
    save(name: string, json: string, samples: SbSampleFile[]): Promise<{ name: string; changed: boolean }>;
    load(name: string): Promise<{ name: string; json: string; samples: SbSampleFile[] }>;
    showFolder(): Promise<void>;
  };
  readonly exports: {
    saveWav(suggested: string, bytes: ArrayBuffer): Promise<string | null>;
    pickFolder(): Promise<string | null>;
    saveStem(folder: string, sub: string, fileName: string, bytes: ArrayBuffer): Promise<string>;
    showItem(file: string): Promise<void>;
  };
}

interface Window {
  beatmaker?: BeatMakerApi;
}

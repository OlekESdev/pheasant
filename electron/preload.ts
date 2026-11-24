import { contextBridge } from 'electron';

// Minimalne, typowane API dla okna programu. W etapie 1 nie ma jeszcze dostępu do plików;
// funkcje zapisu i odczytu projektów dojdą w kolejnych etapach, tylko tutaj i tylko do folderów programu.
const api = Object.freeze({
  apiVersion: 1 as const,
  platform: process.platform,
});

export type BeatMakerApi = typeof api;

contextBridge.exposeInMainWorld('beatmaker', api);

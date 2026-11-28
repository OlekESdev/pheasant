import fs from 'node:fs';
import path from 'node:path';

// Foldery programu w Dokumentach. Program nazywał się wcześniej „Słuchaj Bażancie” i miał polskie nazwy podfolderów —
// przy pierwszym uruchomieniu nowej wersji istniejące foldery są przenoszone pod nowe nazwy (zwykła zmiana nazwy,
// bez kopiowania). Jeśli przeniesienie się nie uda (np. plik otwarty w innym programie), zostaje stary folder.

export const APP_FOLDER = 'Pheasant';
export const LEGACY_APP_FOLDER = 'Słuchaj Bażancie';

const SUB = {
  projects: ['Projects', 'Projekty'],
  deletedProjects: ['Deleted projects', 'Usunięte projekty'],
  exports: ['Exports', 'Eksport'],
  themes: ['Themes', 'Motywy'],
  settings: ['Settings', 'Ustawienia'],
  library: ['Library', 'Biblioteka'],
} as const;

export type AppFolders = { -readonly [K in keyof typeof SUB]: string };

/** Przenosi `from` na `to`, jeśli `to` jeszcze nie istnieje. Zwraca ścieżkę, której należy używać. */
function migrate(from: string, to: string): string {
  if (fs.existsSync(to) || !fs.existsSync(from)) return fs.existsSync(to) ? to : fs.existsSync(from) ? from : to;
  try {
    fs.renameSync(from, to);
    return to;
  } catch {
    return from;
  }
}

/** Ustala (i w razie potrzeby przenosi) foldery programu w podanym folderze Dokumentów. */
export function resolveAppFolders(documents: string): AppFolders {
  const base = migrate(path.join(documents, LEGACY_APP_FOLDER), path.join(documents, APP_FOLDER));
  const out = {} as AppFolders;
  for (const key of Object.keys(SUB) as (keyof typeof SUB)[]) {
    const [name, legacy] = SUB[key];
    out[key] = migrate(path.join(base, legacy), path.join(base, name));
  }
  return out;
}

/** Folder danych przeglądarki (układ okien, autozapis, język): stary, jeśli już istnieje — żeby nic nie zginęło. */
export function resolveUserData(appData: string): string {
  const legacy = path.join(appData, LEGACY_APP_FOLDER);
  return fs.existsSync(legacy) ? legacy : path.join(appData, APP_FOLDER);
}

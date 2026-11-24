// Zapis i odczyt projektów na dysku. Czyste funkcje na node:fs (bez Electrona), testowane.
// Wszystkie ścieżki są budowane tutaj z oczyszczonych nazw, więc okno programu nie może
// sięgnąć poza folder projektów.
import fs from 'node:fs';
import path from 'node:path';

export const PROJECT_FILE = 'projekt.json';
export const SAMPLES_DIR = 'samples';
export const VERSIONS_DIR = 'versions';
export const MAX_VERSIONS = 50;
export const MAX_PROJECT_BYTES = 20 * 1024 * 1024;
export const MAX_SAMPLE_BYTES = 60 * 1024 * 1024;
export const MAX_EXPORT_BYTES = 1024 * 1024 * 1024;

/** Bezpieczna nazwa pliku/folderu w Windows. */
export function safeName(name: unknown, fallback = 'Projekt'): string {
  if (typeof name !== 'string') return fallback;
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .replace(/^[. ]+/, '')
    .slice(0, 80);
  if (!cleaned || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(cleaned)) return fallback;
  return cleaned;
}

/** Identyfikator próbki: tylko litery, cyfry, myślnik i podkreślnik. */
export function isSampleId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id);
}

/** Ścieżka wewnątrz folderu bazowego; rzuca błąd przy próbie wyjścia poza niego. */
export function inside(base: string, ...parts: string[]): string {
  const full = path.resolve(base, ...parts);
  const rel = path.relative(path.resolve(base), full);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('niedozwolona ścieżka');
  return full;
}

export interface ProjectInfo {
  name: string;
  modified: number;
}

export function listProjects(root: string): ProjectInfo[] {
  if (!fs.existsSync(root)) return [];
  const out: ProjectInfo[] = [];
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (!e.isDirectory() || safeName(e.name, '') !== e.name) continue;
    const file = path.join(root, e.name, PROJECT_FILE);
    try {
      out.push({ name: e.name, modified: fs.statSync(file).mtimeMs });
    } catch {
      // folder bez projektu
    }
  }
  return out.sort((a, b) => b.modified - a.modified);
}

export function projectExists(root: string, name: string): boolean {
  return fs.existsSync(inside(root, safeName(name), PROJECT_FILE));
}

/** Identyfikatory próbek, których jeszcze nie ma w folderze projektu. */
export function missingSamples(root: string, name: string, ids: readonly unknown[]): string[] {
  const dir = inside(root, safeName(name), SAMPLES_DIR);
  return ids.filter(isSampleId).filter((id) => !fs.existsSync(path.join(dir, `${id}.bin`)));
}

export interface SampleFile {
  id: string;
  name: string;
  bytes: Uint8Array;
}

/**
 * Zapisuje projekt. Poprzednia wersja trafia do versions/ (najwyżej 50 ostatnich).
 * Zapis jest atomowy: najpierw plik tymczasowy, potem zmiana nazwy.
 */
export function saveProject(root: string, name: string, json: string, samples: readonly SampleFile[] = [], now = Date.now()): { name: string; changed: boolean } {
  if (typeof json !== 'string' || json.length > MAX_PROJECT_BYTES) throw new Error('za duży projekt');
  JSON.parse(json);
  const safe = safeName(name);
  const dir = inside(root, safe);
  fs.mkdirSync(path.join(dir, SAMPLES_DIR), { recursive: true });
  fs.mkdirSync(path.join(dir, VERSIONS_DIR), { recursive: true });

  for (const s of samples) {
    if (!isSampleId(s.id) || !(s.bytes instanceof Uint8Array) || s.bytes.byteLength > MAX_SAMPLE_BYTES) continue;
    const file = path.join(dir, SAMPLES_DIR, `${s.id}.bin`);
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(file, s.bytes);
    fs.writeFileSync(path.join(dir, SAMPLES_DIR, `${s.id}.json`), JSON.stringify({ name: String(s.name).slice(0, 200) }));
  }

  const file = path.join(dir, PROJECT_FILE);
  let changed = true;
  if (fs.existsSync(file)) {
    const old = fs.readFileSync(file, 'utf8');
    if (old === json) changed = false;
    else {
      const stamp = new Date(now).toISOString().replace(/[:.]/g, '-');
      fs.writeFileSync(path.join(dir, VERSIONS_DIR, `${stamp}.json`), old);
      pruneVersions(path.join(dir, VERSIONS_DIR));
    }
  }
  if (changed) {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, file);
  }
  return { name: safe, changed };
}

function pruneVersions(dir: string): void {
  const files = fs
    .readdirSync(dir)
    .filter((f: string) => f.endsWith('.json'))
    .sort();
  for (const f of files.slice(0, Math.max(0, files.length - MAX_VERSIONS))) fs.unlinkSync(path.join(dir, f));
}

export function loadProject(root: string, name: string): { name: string; json: string; samples: SampleFile[] } {
  const safe = safeName(name);
  const dir = inside(root, safe);
  const json = fs.readFileSync(path.join(dir, PROJECT_FILE), 'utf8');
  if (json.length > MAX_PROJECT_BYTES) throw new Error('za duży projekt');
  const samples: SampleFile[] = [];
  const sdir = path.join(dir, SAMPLES_DIR);
  if (fs.existsSync(sdir)) {
    for (const f of fs.readdirSync(sdir)) {
      if (!f.endsWith('.bin')) continue;
      const id = f.slice(0, -4);
      if (!isSampleId(id)) continue;
      const full = path.join(sdir, f);
      if (fs.statSync(full).size > MAX_SAMPLE_BYTES) continue;
      let sname = id;
      try {
        sname = String((JSON.parse(fs.readFileSync(path.join(sdir, `${id}.json`), 'utf8')) as { name?: unknown }).name ?? id);
      } catch {
        // brak opisu
      }
      samples.push({ id, name: sname, bytes: new Uint8Array(fs.readFileSync(full)) });
    }
  }
  return { name: safe, json, samples };
}

/** Wolna nazwa: „Beat”, „Beat 2”, „Beat 3”… */
export function freeName(root: string, base: string): string {
  const safe = safeName(base);
  if (!projectExists(root, safe)) return safe;
  for (let i = 2; i < 1000; i++) {
    const n = safeName(`${safe} ${i}`);
    if (!projectExists(root, n)) return n;
  }
  return safeName(`${safe} ${Date.now()}`);
}

// ---------- Motywy i ustawienia (pliki JSON w folderach programu) ----------

export const MAX_JSON_BYTES = 1024 * 1024;
export const SETTINGS_KEYS = ['skroty', 'ustawienia'] as const;
export type SettingsKey = (typeof SETTINGS_KEYS)[number];

export function isSettingsKey(v: unknown): v is SettingsKey {
  return typeof v === 'string' && (SETTINGS_KEYS as readonly string[]).includes(v);
}

/** Wszystkie pliki .json z folderu (bez podfolderów), najwyżej `max` sztuk. */
export function listJson(dir: string, max = 100): { file: string; text: string }[] {
  if (!fs.existsSync(dir)) return [];
  const out: { file: string; text: string }[] = [];
  for (const f of fs.readdirSync(dir).sort()) {
    if (out.length >= max) break;
    if (!f.toLowerCase().endsWith('.json')) continue;
    const name = f.slice(0, -5);
    if (safeName(name, '') !== name) continue;
    const full = path.join(dir, f);
    try {
      const st = fs.statSync(full);
      if (!st.isFile() || st.size > MAX_JSON_BYTES) continue;
      out.push({ file: name, text: fs.readFileSync(full, 'utf8') });
    } catch {
      // plik zniknął w międzyczasie
    }
  }
  return out;
}

export function readJson(dir: string, name: string): string | null {
  const file = inside(dir, `${safeName(name)}.json`);
  try {
    if (fs.statSync(file).size > MAX_JSON_BYTES) return null;
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

/** Zapis atomowy; treść musi być poprawnym JSON-em. Zwraca użytą nazwę pliku (bez .json). */
export function writeJson(dir: string, name: string, text: string): string {
  if (typeof text !== 'string' || text.length > MAX_JSON_BYTES) throw new Error('za duży plik');
  JSON.parse(text);
  fs.mkdirSync(dir, { recursive: true });
  const safe = safeName(name, 'plik');
  const file = inside(dir, `${safe}.json`);
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return safe;
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
  return safe;
}

// Zapis i odczyt projektów na dysku. Czyste funkcje na node:fs (bez Electrona), testowane.
// Wszystkie ścieżki są budowane tutaj z oczyszczonych nazw, więc okno programu nie może
// sięgnąć poza folder projektów.
import { createHash } from 'node:crypto';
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
  /** Krótkie informacje do biblioteki bitów (mogą być puste, gdy plik jest uszkodzony). */
  bpm?: number;
  key?: { root: number; mode: string };
  /** Długość utworu w taktach (playlista). */
  bars?: number;
  sounds?: number;
  vocal?: boolean;
}

/** Odczyt podstawowych danych z projekt.json bez pełnego sprawdzania (to robi program przy otwarciu). */
export function projectSummary(json: string): Omit<ProjectInfo, 'name' | 'modified'> {
  try {
    const d = JSON.parse(json) as Record<string, unknown>;
    const out: Omit<ProjectInfo, 'name' | 'modified'> = {};
    if (typeof d['bpm'] === 'number' && Number.isFinite(d['bpm'])) out.bpm = Math.round(d['bpm']);
    const k = d['key'] as { root?: unknown; mode?: unknown } | undefined;
    if (k && typeof k.root === 'number' && (k.mode === 'major' || k.mode === 'minor')) out.key = { root: Math.round(k.root) % 12, mode: k.mode };
    const arr = d['arrangement'] as { clips?: { start?: unknown; length?: unknown }[] } | undefined;
    const end = Array.isArray(arr?.clips) ? arr.clips.reduce((m, c) => Math.max(m, Number(c.start) + Number(c.length) || 0), 0) : 0;
    out.bars = Math.max(1, Math.ceil(end / 16));
    if (Array.isArray(d['channels'])) out.sounds = d['channels'].length;
    const v = d['voice'] as { clips?: unknown[] } | undefined;
    out.vocal = Array.isArray(v?.clips) && v.clips.length > 0;
    return out;
  } catch {
    return {};
  }
}

export function listProjects(root: string): ProjectInfo[] {
  if (!fs.existsSync(root)) return [];
  const out: ProjectInfo[] = [];
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (!e.isDirectory() || safeName(e.name, '') !== e.name) continue;
    const file = path.join(root, e.name, PROJECT_FILE);
    try {
      const st = fs.statSync(file);
      const summary = st.size <= MAX_PROJECT_BYTES ? projectSummary(fs.readFileSync(file, 'utf8')) : {};
      out.push({ name: e.name, modified: st.mtimeMs, ...summary });
    } catch {
      // folder bez projektu
    }
  }
  return out.sort((a, b) => b.modified - a.modified);
}

const sameName = (a: string, b: string) => a.toLocaleLowerCase('pl') === b.toLocaleLowerCase('pl');

/** Zmiana nazwy projektu (folderu). Zwraca nową nazwę; zajęta nazwa = błąd. */
export function renameProject(root: string, from: string, to: string): string {
  const a = safeName(from);
  const b = safeName(to);
  const src = inside(root, a);
  if (!fs.existsSync(path.join(src, PROJECT_FILE))) throw new Error('brak projektu');
  if (a === b) return b;
  if (!sameName(a, b) && fs.existsSync(inside(root, b))) throw new Error('nazwa zajęta');
  if (sameName(a, b)) {
    // Windows nie rozróżnia wielkości liter — zmiana przez nazwę tymczasową
    const tmp = inside(root, `${a}.zmiana-${Date.now()}`);
    fs.renameSync(src, tmp);
    fs.renameSync(tmp, inside(root, b));
  } else fs.renameSync(src, inside(root, b));
  return b;
}

/** Kopia projektu (bez historii wersji) pod wolną nazwą „… (kopia)”. */
export function duplicateProject(root: string, name: string): string {
  const a = safeName(name);
  const src = inside(root, a);
  if (!fs.existsSync(path.join(src, PROJECT_FILE))) throw new Error('brak projektu');
  const b = freeName(root, `${a} (kopia)`);
  const dst = inside(root, b);
  fs.mkdirSync(path.join(dst, VERSIONS_DIR), { recursive: true });
  fs.copyFileSync(path.join(src, PROJECT_FILE), path.join(dst, PROJECT_FILE));
  const sdir = path.join(src, SAMPLES_DIR);
  if (fs.existsSync(sdir)) fs.cpSync(sdir, path.join(dst, SAMPLES_DIR), { recursive: true });
  else fs.mkdirSync(path.join(dst, SAMPLES_DIR), { recursive: true });
  return b;
}

export interface DeletedProject {
  /** Nazwa folderu w koszu (do przywrócenia). */
  id: string;
  name: string;
  deleted: number;
}

const TRASH_SEP = '~';

/** Usunięcie projektu = przeniesienie do kosza (folder obok projektów); da się przywrócić. */
export function trashProject(root: string, trash: string, name: string, now = Date.now()): DeletedProject {
  const a = safeName(name);
  const src = inside(root, a);
  if (!fs.existsSync(path.join(src, PROJECT_FILE))) throw new Error('brak projektu');
  fs.mkdirSync(trash, { recursive: true });
  const id = `${a}${TRASH_SEP}${now}`;
  fs.renameSync(src, inside(trash, id));
  return { id, name: a, deleted: now };
}

export function listTrashedProjects(trash: string): DeletedProject[] {
  if (!fs.existsSync(trash)) return [];
  const out: DeletedProject[] = [];
  for (const e of fs.readdirSync(trash, { withFileTypes: true })) {
    const i = e.name.lastIndexOf(TRASH_SEP);
    if (!e.isDirectory() || i <= 0) continue;
    const deleted = Number(e.name.slice(i + 1));
    if (!Number.isFinite(deleted)) continue;
    out.push({ id: e.name, name: e.name.slice(0, i), deleted });
  }
  return out.sort((a, b) => b.deleted - a.deleted);
}

/** Przywraca projekt z kosza (pod wolną nazwą, gdy oryginalna jest zajęta). */
export function restoreProject(root: string, trash: string, id: string): string {
  if (typeof id !== 'string' || !listTrashedProjects(trash).some((d) => d.id === id)) throw new Error('brak w koszu');
  const name = freeName(root, id.slice(0, id.lastIndexOf(TRASH_SEP)));
  fs.renameSync(inside(trash, id), inside(root, name));
  return name;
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

// ---------- Biblioteka CC0: pliki użytkownika z rejestrem licencji ----------
// Folder: Dokumenty\Słuchaj Bażancie\Biblioteka — CC0\<sha>.<ext>, rejestr.json (dane) i REJESTR.md (do wglądu/przy sprzedaży bitów).

export const CC0_EXTS = ['wav', 'mp3', 'ogg', 'flac', 'm4a', 'aiff', 'aif'] as const;
export const CC0_LICENSE = 'CC0-1.0';

export interface Cc0Entry {
  id: string;
  name: string;
  file: string;
  sha256: string;
  source: string;
  author: string;
  license: typeof CC0_LICENSE;
  added: string;
  category: string;
  tags: string[];
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');

export function readRegistry(libDir: string): Cc0Entry[] {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(libDir, 'rejestr.json'), 'utf8')) as { entries?: unknown };
    if (!Array.isArray(raw.entries)) return [];
    return raw.entries.filter((e): e is Cc0Entry => typeof e === 'object' && e !== null && /^cc0-[0-9a-f]{16}$/.test(String((e as Cc0Entry).id)));
  } catch {
    return [];
  }
}

function registryMarkdown(entries: readonly Cc0Entry[]): string {
  const rows = entries.map((e) => `| ${e.name.replace(/\|/g, '/')} | ${e.author.replace(/\|/g, '/') || '—'} | ${e.source.replace(/\|/g, '/') || '—'} | ${e.license} | ${e.added.slice(0, 10)} | \`${e.sha256}\` |`);
  return [
    '# Rejestr dźwięków CC0',
    '',
    'Pliki dodane do biblioteki programu „Słuchaj Bażancie” jako CC0 (domena publiczna). Plik tworzy program — nie edytuj go ręcznie.',
    'Suma SHA-256 pozwala sprawdzić, że plik w folderze `CC0` to dokładnie ten sam plik, który pobrano ze źródła.',
    '',
    '| Nazwa | Autor | Źródło | Licencja | Data dodania | SHA-256 |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

/** Dodaje plik CC0: liczy SHA-256, kopiuje do biblioteki i wpisuje do rejestru. Ten sam plik drugi raz nie jest dodawany. */
export function addCc0(libDir: string, meta: Record<string, unknown>, bytes: Uint8Array, now = new Date()): { entry: Cc0Entry; duplicate: boolean } {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0 || bytes.byteLength > MAX_SAMPLE_BYTES) throw new Error('zły plik');
  const ext = text(meta['ext'], 8).toLowerCase();
  if (!(CC0_EXTS as readonly string[]).includes(ext)) throw new Error('nieobsługiwany format');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const id = `cc0-${sha256.slice(0, 16)}`;
  const entries = readRegistry(libDir);
  const existing = entries.find((e) => e.sha256 === sha256);
  if (existing) return { entry: existing, duplicate: true };
  const dir = path.join(libDir, 'CC0');
  fs.mkdirSync(dir, { recursive: true });
  const file = `${sha256.slice(0, 16)}.${ext}`;
  fs.writeFileSync(path.join(dir, file), bytes);
  const entry: Cc0Entry = {
    id,
    name: text(meta['name'], 80) || file,
    file,
    sha256,
    source: text(meta['source'], 300),
    author: text(meta['author'], 120),
    license: CC0_LICENSE,
    added: now.toISOString(),
    category: text(meta['category'], 20) || 'perc',
    tags: Array.isArray(meta['tags']) ? (meta['tags'] as unknown[]).map((t) => text(t, 24).toLowerCase()).filter(Boolean).slice(0, 12) : [],
  };
  const next = [...entries, entry];
  writeJson(libDir, 'rejestr', JSON.stringify({ version: 1, license: CC0_LICENSE, entries: next }, null, 2));
  fs.writeFileSync(path.join(libDir, 'REJESTR.md'), registryMarkdown(next));
  return { entry, duplicate: false };
}

export function readCc0(libDir: string, id: unknown): Uint8Array | null {
  const e = readRegistry(libDir).find((x) => x.id === id);
  if (!e || !/^[0-9a-f]{16}\.[a-z0-9]{2,5}$/.test(e.file)) return null;
  try {
    const full = inside(path.join(libDir, 'CC0'), e.file);
    return new Uint8Array(fs.readFileSync(full));
  } catch {
    return null;
  }
}

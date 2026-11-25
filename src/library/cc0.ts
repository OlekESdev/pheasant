import { create } from 'zustand';
import { loadSample, MAX_IMPORT_BYTES, saveSample } from './sampleStore';
import { fold, type SoundCategory } from './presets';

// Dźwięki CC0 dodane przez użytkownika. Plik trafia do IndexedDB (do grania) i do folderu biblioteki
// z wpisem w rejestrze: źródło, autor, licencja, data, SHA-256.

export const CC0_EXT = ['wav', 'mp3', 'ogg', 'flac', 'm4a', 'aiff', 'aif'];
const LOCAL_KEY = 'sb.cc0';

export const useCc0 = create<{ entries: SbCc0Entry[] }>(() => ({ entries: [] }));

export interface Cc0Form {
  source: string;
  author: string;
  category: SoundCategory;
  tags: string;
  confirmed: boolean;
}

export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function parseTags(s: string): string[] {
  return [
    ...new Set(
      s
        .split(/[,;\n]+/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 12);
}

export function extOf(name: string): string {
  return (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase();
}

function saveLocal(entries: SbCc0Entry[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(entries));
  } catch {
    // brak pamięci
  }
}

export async function loadCc0(): Promise<void> {
  const api = window.beatmaker?.library;
  try {
    const entries = api ? await api.list() : (JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as SbCc0Entry[]);
    useCc0.setState({ entries });
  } catch {
    useCc0.setState({ entries: [] });
  }
}

/** Upewnia się, że plik CC0 jest w IndexedDB (np. po przeniesieniu biblioteki na inny komputer). */
export async function ensureCc0Sample(e: SbCc0Entry): Promise<boolean> {
  if (await loadSample(e.id)) return true;
  const bytes = await window.beatmaker?.library.read(e.id);
  if (!bytes) return false;
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  await saveSample({ id: e.id, name: e.name, bytes: buf, added: Date.now() });
  return true;
}

export interface ImportResult {
  added: SbCc0Entry[];
  duplicates: number;
  failed: string[];
}

/** Importuje pliki jako CC0. `decode` sprawdza, czy to naprawdę dźwięk (rzuca błąd, gdy nie). */
export async function importCc0(files: readonly File[], form: Cc0Form, decode: (b: ArrayBuffer) => Promise<unknown>): Promise<ImportResult> {
  const res: ImportResult = { added: [], duplicates: 0, failed: [] };
  if (!form.confirmed) return res;
  const api = window.beatmaker?.library;
  for (const file of files) {
    const ext = extOf(file.name);
    if (!CC0_EXT.includes(ext) || file.size > MAX_IMPORT_BYTES) {
      res.failed.push(file.name);
      continue;
    }
    try {
      const bytes = await file.arrayBuffer();
      await decode(bytes.slice(0));
      const name = file.name.replace(/\.[^.]+$/, '').slice(0, 80);
      const meta = { name, ext, source: form.source.trim(), author: form.author.trim(), category: form.category, tags: parseTags(form.tags) };
      let entry: SbCc0Entry;
      let duplicate = false;
      if (api) ({ entry, duplicate } = await api.add(meta, bytes));
      else {
        const sha = await sha256Hex(bytes);
        const old = useCc0.getState().entries.find((e) => e.sha256 === sha);
        duplicate = !!old;
        entry = old ?? { ...meta, id: `cc0-${sha.slice(0, 16)}`, file: `${sha.slice(0, 16)}.${ext}`, sha256: sha, license: 'CC0-1.0', added: new Date().toISOString() };
      }
      await saveSample({ id: entry.id, name: entry.name, bytes, added: Date.now() });
      if (duplicate) res.duplicates++;
      else res.added.push(entry);
    } catch {
      res.failed.push(file.name);
    }
  }
  if (res.added.length) {
    const entries = [...useCc0.getState().entries, ...res.added];
    useCc0.setState({ entries });
    if (!api) saveLocal(entries);
  }
  return res;
}

export function searchCc0(entries: readonly SbCc0Entry[], query: string, category: string, filter: { genre?: string | null; character?: string | null } = {}): SbCc0Entry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return entries.filter((e) => {
    if (category !== 'all' && category !== 'cc0' && e.category !== category) return false;
    if (filter.genre && !e.tags.includes(filter.genre)) return false;
    if (filter.character && !e.tags.includes(filter.character)) return false;
    const hay = fold(`${e.name} ${e.category} ${e.tags.join(' ')} ${e.author} cc0`);
    return words.every((w) => hay.includes(w));
  });
}

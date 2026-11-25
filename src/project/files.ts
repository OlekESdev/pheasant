// Projekty w plikach: Dokumenty\Słuchaj Bażancie\Projekty\<nazwa>\ (projekt.json, samples\, versions\).
import { loadSample, saveSample } from '../library/sampleStore';
import { useProject } from './store';
import type { ProjectDoc } from './types';
import { createDefaultProject } from './defaultProject';
import { validateProject } from './validate';

export const AUTOSAVE_MS = 30_000;
const LAST_KEY = 'sb.project.name';

export function filesAvailable(): boolean {
  return !!window.beatmaker?.projects;
}

function api() {
  const a = window.beatmaker;
  if (!a?.projects) throw new Error('Zapis plików działa tylko w programie (nie w przeglądarce).');
  return a;
}

function status(text: string, error = false): void {
  useProject.getState().setFileState({ fileStatus: { text, at: Date.now(), error } });
}

function importedIds(doc: ProjectDoc): string[] {
  const ids = new Set<string>();
  for (const c of doc.channels) if (c.sample?.source.type === 'import') ids.add(c.sample.source.id);
  for (const t of doc.voice?.takes ?? []) ids.add(t.id);
  return [...ids];
}

let saving: Promise<boolean> | null = null;

/** Zapisuje projekt pod nazwą (bieżącą albo nową). Zwraca true, gdy się udało. */
export async function saveProjectFile(name?: string): Promise<boolean> {
  if (saving) await saving;
  saving = doSave(name);
  try {
    return await saving;
  } finally {
    saving = null;
  }
}

async function doSave(name?: string): Promise<boolean> {
  const st = useProject.getState();
  const target = name ?? st.projectName;
  if (!target) return false;
  const doc = st.doc;
  try {
    const a = api();
    const missing = await a.projects.missingSamples(target, importedIds(doc));
    const samples: SbSampleFile[] = [];
    for (const id of missing) {
      const s = await loadSample(id);
      if (s) samples.push({ id, name: s.name, bytes: new Uint8Array(s.bytes) });
    }
    const res = await a.projects.save(target, JSON.stringify(doc), samples);
    useProject.getState().setFileState({ projectName: res.name, savedDoc: doc });
    try {
      localStorage.setItem(LAST_KEY, res.name);
    } catch {
      // brak pamięci przeglądarki
    }
    status(`Zapisano „${res.name}”`);
    return true;
  } catch (err) {
    console.error(err);
    status('Nie udało się zapisać projektu', true);
    return false;
  }
}

/** Zapis pod nową nazwą; jeśli nazwa jest zajęta, dobiera wolną („Beat 2”). */
export async function saveProjectAs(name: string, overwrite = false): Promise<boolean> {
  const a = api();
  const target = overwrite ? name : await a.projects.freeName(name);
  return saveProjectFile(target);
}

export async function openProjectFile(name: string): Promise<boolean> {
  try {
    const a = api();
    await flushAutosave();
    const res = await a.projects.load(name);
    for (const s of res.samples) {
      if (!(await loadSample(s.id))) {
        const bytes = s.bytes.buffer.slice(s.bytes.byteOffset, s.bytes.byteOffset + s.bytes.byteLength) as ArrayBuffer;
        await saveSample({ id: s.id, name: s.name, bytes, added: Date.now() });
      }
    }
    const doc = validateProject(JSON.parse(res.json));
    if (!doc) throw new Error('uszkodzony plik projektu');
    const st = useProject.getState();
    st.setPlaying(false);
    st.loadDoc(doc);
    st.setFileState({ projectName: res.name, savedDoc: doc });
    try {
      localStorage.setItem(LAST_KEY, res.name);
    } catch {
      // brak pamięci przeglądarki
    }
    status(`Otwarto „${res.name}”`);
    return true;
  } catch (err) {
    console.error(err);
    status('Nie udało się otworzyć projektu', true);
    return false;
  }
}

export async function newProject(from?: ProjectDoc): Promise<void> {
  await flushAutosave();
  const st = useProject.getState();
  st.setPlaying(false);
  const doc = from ?? createDefaultProject();
  st.loadDoc(doc);
  // pusty nowy projekt nie jest „zmieniony” — autozapis ruszy dopiero po pierwszej zmianie
  st.setFileState({ projectName: null, savedDoc: doc });
  try {
    localStorage.removeItem(LAST_KEY);
  } catch {
    // brak pamięci przeglądarki
  }
  status('Nowy projekt');
}

export function isDirty(): boolean {
  const s = useProject.getState();
  return s.doc !== s.savedDoc;
}

/** Zapisuje zmiany, jeśli są (przed otwarciem innego projektu i co 30 s). */
export async function flushAutosave(): Promise<void> {
  if (!filesAvailable() || !isDirty()) return;
  const st = useProject.getState();
  if (!st.projectName) {
    // Projekt bez nazwy dostaje ją przy pierwszym autozapisie, żeby nic nie zginęło.
    const today = new Date();
    const base = `Beat ${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    await saveProjectAs(base);
    return;
  }
  await saveProjectFile();
}

/** Włącza autozapis co 30 s; przy starcie pamięta nazwę ostatniego projektu. */
export function startAutosave(): void {
  if (!filesAvailable()) return;
  try {
    const last = localStorage.getItem(LAST_KEY);
    if (last) useProject.getState().setFileState({ projectName: last });
  } catch {
    // brak pamięci przeglądarki
  }
  setInterval(() => {
    const s = useProject.getState();
    // nie przerywaj grania ciężkim zapisem? zapis jest szybki i w tle — wystarczy, że nie trwa już inny
    if (!saving && s.doc !== s.savedDoc && s.doc.channels.length > 0) void flushAutosave();
  }, AUTOSAVE_MS);
}

/** Otwiera projekt zbudowany z importu (MIDI / FL Studio) i od razu zapisuje go pod nazwą pliku. */
export async function openImported(doc: ProjectDoc): Promise<void> {
  await flushAutosave();
  const st = useProject.getState();
  st.setPlaying(false);
  st.loadDoc(doc);
  st.setFileState({ projectName: null, savedDoc: null });
  if (filesAvailable()) await saveProjectAs(doc.name || 'Import');
  status(`Zaimportowano „${doc.name}”`);
}

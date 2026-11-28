// Projekty w plikach: Dokumenty\Słuchaj Bażancie\Projekty\<nazwa>\ (projekt.json, samples\, versions\).
import { loadSample, saveSample } from '../library/sampleStore';
import { useProject } from './store';
import type { ProjectDoc } from './types';
import { createDefaultProject } from './defaultProject';
import { validateProject } from './validate';
import { t } from '../locale/lang';

export const AUTOSAVE_MS = 30_000;
const LAST_KEY = 'sb.project.name';
/** Nazwy nadane automatycznie (autozapis) — przy Ctrl+S program zapyta o prawdziwą nazwę. */
const AUTO_KEY = 'sb.project.autoNames';

function autoNames(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(AUTO_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-200) : [];
  } catch {
    return [];
  }
}
function setAutoName(name: string, auto: boolean): void {
  const list = autoNames().filter((n) => n !== name);
  if (auto) list.push(name);
  try {
    localStorage.setItem(AUTO_KEY, JSON.stringify(list));
  } catch {
    // brak pamięci przeglądarki
  }
}
/** Czy nazwę nadał program (np. „Beat 2026-11-28”), a nie użytkownik. */
export function isAutoNamed(name: string | null): boolean {
  return !name || autoNames().includes(name);
}
function rememberLast(name: string | null): void {
  try {
    if (name) localStorage.setItem(LAST_KEY, name);
    else localStorage.removeItem(LAST_KEY);
  } catch {
    // brak pamięci przeglądarki
  }
}

export function filesAvailable(): boolean {
  return !!window.beatmaker?.projects;
}

function api() {
  const a = window.beatmaker;
  if (!a?.projects) throw new Error(t('Zapis plików działa tylko w programie (nie w przeglądarce).', 'Saving files only works in the app (not in a browser).'));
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
    status(t(`Zapisano „${res.name}”`, `Saved “${res.name}”`));
    return true;
  } catch (err) {
    console.error(err);
    status(t('Nie udało się zapisać projektu', 'Couldn’t save the project'), true);
    return false;
  }
}

/** Zapis pod nową nazwą; jeśli nazwa jest zajęta, dobiera wolną („Beat 2”). */
export async function saveProjectAs(name: string, overwrite = false, auto = false): Promise<boolean> {
  const a = api();
  const target = overwrite ? name : await a.projects.freeName(name);
  const ok = await saveProjectFile(target);
  const saved = useProject.getState().projectName;
  if (ok && saved) setAutoName(saved, auto);
  return ok;
}

/** Zmiana nazwy projektu na dysku (także otwartego — wtedy najpierw zapisuje zmiany). Zwraca nową nazwę albo null. */
export async function renameProjectFile(from: string, to: string): Promise<string | null> {
  const st = useProject.getState();
  const current = st.projectName === from;
  try {
    if (current) await flushAutosave();
    const name = await api().projects.rename(from, to);
    setAutoName(from, false);
    setAutoName(name, false);
    if (current) {
      useProject.getState().setFileState({ projectName: name });
      rememberLast(name);
    }
    status(t(`Zmieniono nazwę na „${name}”`, `Renamed to “${name}”`));
    return name;
  } catch (err) {
    console.error(err);
    status(t('Nie udało się zmienić nazwy (może jest już bit o tej nazwie?)', 'Couldn’t rename (maybe there’s already a beat with this name?)'), true);
    return null;
  }
}

/** Nadaje nazwę bieżącemu bitowi: zmiana nazwy zapisanego albo pierwszy zapis nowego. */
export async function nameCurrentProject(name: string): Promise<boolean> {
  const st = useProject.getState();
  const clean = name.trim();
  if (!clean) return false;
  if (st.projectName) {
    if (clean === st.projectName) {
      setAutoName(clean, false);
      return saveProjectFile();
    }
    const ok = !!(await renameProjectFile(st.projectName, clean));
    if (ok) await saveProjectFile();
    return ok;
  }
  return saveProjectAs(clean);
}

export async function duplicateProjectFile(name: string): Promise<string | null> {
  try {
    if (useProject.getState().projectName === name) await flushAutosave();
    const copy = await api().projects.duplicate(name);
    status(t(`Utworzono kopię „${copy}”`, `Created the copy “${copy}”`));
    return copy;
  } catch (err) {
    console.error(err);
    status(t('Nie udało się zrobić kopii', 'Couldn’t make a copy'), true);
    return null;
  }
}

/** Usuwa projekt do kosza (da się przywrócić). Otwarty projekt zamyka się (zaczyna się nowy, pusty). */
export async function trashProjectFile(name: string): Promise<SbDeletedProject | null> {
  try {
    const st = useProject.getState();
    const current = st.projectName === name;
    if (current) await flushAutosave();
    const d = await api().projects.trash(name);
    setAutoName(name, false);
    if (current) await newProject();
    status(t(`Usunięto „${name}” — można przywrócić`, `Deleted “${name}” — it can be restored`));
    return d;
  } catch (err) {
    console.error(err);
    status(t('Nie udało się usunąć projektu', 'Couldn’t delete the project'), true);
    return null;
  }
}

export async function restoreProjectFile(id: string): Promise<string | null> {
  try {
    const name = await api().projects.restore(id);
    status(t(`Przywrócono „${name}”`, `Restored “${name}”`));
    return name;
  } catch (err) {
    console.error(err);
    status(t('Nie udało się przywrócić projektu', 'Couldn’t restore the project'), true);
    return null;
  }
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
    status(t(`Otwarto „${res.name}”`, `Opened “${res.name}”`));
    return true;
  } catch (err) {
    console.error(err);
    status(t('Nie udało się otworzyć projektu', 'Couldn’t open the project'), true);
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
  status(t('Nowy projekt', 'New project'));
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
    // Gotowy bit nosi nazwę szablonu; Ctrl+S i tak zapyta potem o własną nazwę.
    const today = new Date();
    const base = `Beat ${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const fromDoc = st.doc.name && !/^(Mój beat|Pierwszy bit|Projekt)/i.test(st.doc.name) ? st.doc.name : null;
    await saveProjectAs(fromDoc ?? base, false, true);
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
  status(t(`Zaimportowano „${doc.name}”`, `Imported “${doc.name}”`));
}

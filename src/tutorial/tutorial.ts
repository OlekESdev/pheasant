import { create } from 'zustand';
import { useExport } from '../export/exporter';
import { createPracticeProject } from '../project/defaultProject';
import { filesAvailable, flushAutosave, newProject, openProjectFile, saveProjectAs } from '../project/files';
import { useProject } from '../project/store';
import type { ProjectDoc } from '../project/types';
import { FIRST_BEAT } from './lessons/firstBeat';
import type { Lesson, TutorialCtx } from './types';

// Silnik lekcji: krok przechodzi dalej dopiero, gdy jego warunek na stanie projektu jest spełniony.
// Lekcja działa w osobnym projekcie ćwiczebnym; przerwanie wraca do projektu użytkownika.

export const PRACTICE_NAME = 'Pierwszy bit (ćwiczenie)';
const KEY = 'sb.tutorial';

interface Saved {
  /** Krok, do którego wrócić przy wznowieniu. */
  step: number;
  finished: boolean;
  /** Czy pokazano już propozycję lekcji (pierwsze uruchomienie). */
  seen: boolean;
  /** Projekt użytkownika, do którego wracamy po lekcji. */
  returnTo: string | null;
}

export interface TutorialState extends Saved {
  active: boolean;
  lesson: Lesson;
  /** Projekt w chwili rozpoczęcia bieżącego kroku. */
  base: ProjectDoc | null;
  exportMark: unknown;
  /** Krótko po wykonaniu kroku pokazujemy „Dobrze!”. */
  justDone: boolean;
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Saved>;
      return {
        step: typeof s.step === 'number' ? s.step : 0,
        finished: !!s.finished,
        seen: !!s.seen,
        returnTo: typeof s.returnTo === 'string' ? s.returnTo : null,
      };
    }
  } catch {
    // brak pamięci
  }
  return { step: 0, finished: false, seen: false, returnTo: null };
}

export const useTutorial = create<TutorialState>(() => ({ ...load(), active: false, lesson: FIRST_BEAT, base: null, exportMark: null, justDone: false }));

function persist(): void {
  const { step, finished, seen, returnTo } = useTutorial.getState();
  try {
    localStorage.setItem(KEY, JSON.stringify({ step, finished, seen, returnTo }));
  } catch {
    // brak pamięci
  }
}

/** W przeglądarce (bez plików) projekt użytkownika przechowujemy w pamięci. */
let stashedDoc: ProjectDoc | null = null;

export function markSeen(): void {
  useTutorial.setState({ seen: true });
  persist();
}

function enterStep(index: number): void {
  const st = useTutorial.getState();
  const step = st.lesson.steps[index];
  if (!step) return;
  const p = useProject.getState();
  if (step.workspace && p.workspace !== step.workspace) p.setWorkspace(step.workspace);
  if (step.panel) setTimeout(() => useProject.getState().showPanel(step.panel!), step.workspace ? 120 : 0);
  step.onEnter?.();
  useTutorial.setState({ step: index, base: p.doc, exportMark: useExport.getState().result, justDone: false });
  persist();
}

/** Start albo wznowienie lekcji. `restart` zaczyna od pierwszego kroku w świeżym projekcie ćwiczebnym. */
export async function startTutorial(restart = false): Promise<void> {
  const st = useTutorial.getState();
  if (st.active && !restart) return;
  markSeen();
  const resume = !restart && !st.finished && st.step > 0;
  if (!st.active) {
    await flushAutosave();
    const p = useProject.getState();
    useTutorial.setState({ returnTo: p.projectName });
    if (!filesAvailable()) stashedDoc = p.doc;
  }
  useProject.getState().setPlaying(false);
  let opened = false;
  if (resume && filesAvailable()) opened = await openProjectFile(PRACTICE_NAME);
  if (!opened) {
    const doc = createPracticeProject();
    const p = useProject.getState();
    p.loadDoc(doc);
    p.setPlayMode('pattern');
    p.setFileState({ projectName: null, savedDoc: null });
    if (filesAvailable()) await saveProjectAs(PRACTICE_NAME, true);
  }
  useTutorial.setState({ active: true, finished: false });
  enterStep(resume && opened ? st.step : 0);
}

/** Przerwanie (krok zostaje zapamiętany) albo zakończenie lekcji: powrót do projektu użytkownika. */
export async function stopTutorial(finished = false): Promise<void> {
  const st = useTutorial.getState();
  if (!st.active) return;
  useTutorial.setState({ active: false, finished: finished || st.finished, step: finished ? 0 : st.step, base: null });
  persist();
  useProject.getState().setPlaying(false);
  await flushAutosave();
  if (filesAvailable()) {
    if (st.returnTo && st.returnTo !== PRACTICE_NAME) await openProjectFile(st.returnTo);
    else await newProject();
  } else if (stashedDoc) {
    useProject.getState().loadDoc(stashedDoc);
    stashedDoc = null;
  }
}

export function nextStep(): void {
  const st = useTutorial.getState();
  if (st.step >= st.lesson.steps.length - 1) {
    void stopTutorial(true);
    return;
  }
  enterStep(st.step + 1);
}

export function previousStep(): void {
  const st = useTutorial.getState();
  if (st.step > 0) enterStep(st.step - 1);
}

export function tutorialCtx(): TutorialCtx | null {
  const t = useTutorial.getState();
  if (!t.active || !t.base) return null;
  const p = useProject.getState();
  const r = useExport.getState().result;
  return {
    doc: p.doc,
    base: t.base,
    playing: p.playing,
    playMode: p.playMode,
    selectedChannelId: p.selectedChannelId,
    exported: r !== t.exportMark && !!r?.ok && (!!r.file || !window.beatmaker),
  };
}

let checking = false;
/** Sprawdza warunek bieżącego kroku; po spełnieniu pokazuje „Dobrze!” i przechodzi dalej. */
export function checkStep(): void {
  const t = useTutorial.getState();
  if (!t.active || t.justDone || checking) return;
  const step = t.lesson.steps[t.step];
  const ctx = tutorialCtx();
  if (!step?.check || !ctx) return;
  if (!step.check(ctx)) return;
  checking = true;
  useTutorial.setState({ justDone: true });
  setTimeout(() => {
    checking = false;
    if (useTutorial.getState().active && useTutorial.getState().step === t.step) nextStep();
  }, 900);
}

/** Podłącza sprawdzanie do zmian w projekcie, odtwarzaniu i eksporcie. */
export function installTutorial(): void {
  useProject.subscribe(() => checkStep());
  useExport.subscribe(() => checkStep());
  setInterval(checkStep, 500);
}

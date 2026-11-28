import { create } from 'zustand';
import { useExport } from '../export/exporter';
import { createPracticeProject } from '../project/defaultProject';
import { filesAvailable, flushAutosave, newProject, openProjectFile, saveProjectAs } from '../project/files';
import { useProject } from '../project/store';
import type { ProjectDoc } from '../project/types';
import type { PanelId } from '../project/store';
import { useTheme } from '../theme/themeStore';
import type { ThemeFile } from '../theme/types';
import { useDialogs } from '../ui/file/dialogs';
import { FIRST_BEAT } from './lessons/firstBeat';
import { LESSONS } from './lessons';
import type { Lesson, TutorialCtx } from './types';

// Silnik lekcji: krok przechodzi dalej dopiero, gdy jego warunek na stanie projektu jest spełniony.
// Lekcja działa w osobnym projekcie ćwiczebnym; przerwanie wraca do projektu użytkownika.

export const PRACTICE_NAME = 'Pierwszy bit (ćwiczenie)';
const KEY = 'sb.tutorial';

export interface LessonProgress {
  /** Krok, do którego wrócić przy wznowieniu. */
  step: number;
  finished: boolean;
}

interface Saved {
  /** Postęp każdej lekcji. */
  lessons: Record<string, LessonProgress>;
  /** Czy pokazano już propozycję lekcji (pierwsze uruchomienie). */
  seen: boolean;
  /** Projekt użytkownika, do którego wracamy po lekcji. */
  returnTo: string | null;
  /** Ostatnio używana lekcja. */
  current: string;
}

export interface TutorialState extends Saved {
  active: boolean;
  lesson: Lesson;
  /** Bieżący krok bieżącej lekcji. */
  step: number;
  /** Czy bieżąca lekcja jest ukończona. */
  finished: boolean;
  /** Projekt w chwili rozpoczęcia bieżącego kroku. */
  base: ProjectDoc | null;
  baseTheme: ThemeFile | null;
  shownPanels: PanelId[];
  exportMark: unknown;
  /** Krótko po wykonaniu kroku pokazujemy „Dobrze!”. */
  justDone: boolean;
  /** Okienko lekcji zwinięte (cały program dostępny bez przyciemnienia). */
  collapsed: boolean;
}

export function lessonById(id: string): Lesson {
  return LESSONS.find((l) => l.id === id) ?? FIRST_BEAT;
}

function load(): Saved {
  const empty: Saved = { lessons: {}, seen: false, returnTo: null, current: FIRST_BEAT.id };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    const s = JSON.parse(raw) as Partial<Saved> & { step?: unknown; finished?: unknown };
    const lessons: Record<string, LessonProgress> = {};
    if (s.lessons && typeof s.lessons === 'object') {
      for (const [id, v] of Object.entries(s.lessons)) {
        if (v && typeof v === 'object') lessons[id] = { step: typeof v.step === 'number' ? v.step : 0, finished: !!v.finished };
      }
    } else if (typeof s.step === 'number' || s.finished) {
      // Starszy zapis: jedna lekcja „Pierwszy bit”.
      lessons[FIRST_BEAT.id] = { step: typeof s.step === 'number' ? s.step : 0, finished: !!s.finished };
    }
    return {
      lessons,
      seen: !!s.seen,
      returnTo: typeof s.returnTo === 'string' ? s.returnTo : null,
      current: typeof s.current === 'string' && LESSONS.some((l) => l.id === s.current) ? s.current : FIRST_BEAT.id,
    };
  } catch {
    return empty;
  }
}

function initial(): TutorialState {
  const saved = load();
  const lesson = lessonById(saved.current);
  const pr = saved.lessons[lesson.id];
  return { ...saved, active: false, lesson, step: pr?.step ?? 0, finished: pr?.finished ?? false, base: null, baseTheme: null, shownPanels: [], exportMark: null, justDone: false, collapsed: false };
}

export const useTutorial = create<TutorialState>(() => initial());

export function lessonProgress(id: string): LessonProgress {
  return useTutorial.getState().lessons[id] ?? { step: 0, finished: false };
}

function persist(): void {
  const { lessons, seen, returnTo, lesson, step, finished } = useTutorial.getState();
  const all = { ...lessons, [lesson.id]: { step, finished } };
  useTutorial.setState({ lessons: all, current: lesson.id });
  try {
    localStorage.setItem(KEY, JSON.stringify({ lessons: all, seen, returnTo, current: lesson.id }));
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
  useTutorial.setState({ step: index, base: p.doc, baseTheme: useTheme.getState().current, shownPanels: [], exportMark: useExport.getState().result, justDone: false });
  persist();
}

function practiceName(lesson: Lesson): string {
  return lesson.practiceName ?? (lesson.id === FIRST_BEAT.id ? PRACTICE_NAME : `Lekcja — ${lesson.title} (ćwiczenie)`);
}

/**
 * Start albo wznowienie lekcji. `restart` zaczyna od pierwszego kroku w świeżym projekcie ćwiczebnym.
 * Bez `lessonId` — ostatnio używana lekcja.
 */
export async function startTutorial(restart = false, lessonId?: string): Promise<void> {
  let st = useTutorial.getState();
  const lesson = lessonById(lessonId ?? st.current);
  if (st.active && !restart && lesson.id === st.lesson.id) return;
  if (st.active) await stopTutorial(false, true);
  st = useTutorial.getState();
  markSeen();
  const pr = lessonProgress(lesson.id);
  const resume = !restart && !pr.finished && pr.step > 0;
  useTutorial.setState({ lesson, step: pr.step, finished: pr.finished, collapsed: false });
  const own = lesson.practice !== 'none';
  if (own) {
    await flushAutosave();
    const p = useProject.getState();
    useTutorial.setState({ returnTo: p.projectName });
    if (!filesAvailable()) stashedDoc = p.doc;
    useProject.getState().setPlaying(false);
    const name = practiceName(lesson);
    let opened = false;
    if (resume && filesAvailable()) opened = await openProjectFile(name);
    if (!opened) {
      const doc = typeof lesson.practice === 'function' ? lesson.practice() : createPracticeProject();
      const q = useProject.getState();
      q.loadDoc(doc);
      q.setPlayMode('pattern');
      q.setFileState({ projectName: null, savedDoc: null });
      if (filesAvailable()) await saveProjectAs(name, true);
    }
    useTutorial.setState({ active: true, finished: false });
    enterStep(resume && opened ? pr.step : 0);
  } else {
    useTutorial.setState({ active: true, finished: false, returnTo: null });
    enterStep(resume ? Math.min(pr.step, lesson.steps.length - 1) : 0);
  }
}

/**
 * Przerwanie (krok zostaje zapamiętany) albo zakończenie lekcji: powrót do projektu użytkownika.
 * `switching` — zaraz zaczyna się inna lekcja (nie wracamy jeszcze do projektu).
 */
export async function stopTutorial(finished = false, switching = false): Promise<void> {
  const st = useTutorial.getState();
  if (!st.active) return;
  useTutorial.setState({ active: false, finished: finished || st.finished, step: finished ? 0 : st.step, base: null, collapsed: false });
  persist();
  if (st.lesson.practice === 'none') return;
  useProject.getState().setPlaying(false);
  await flushAutosave();
  if (switching) return;
  if (filesAvailable()) {
    if (st.returnTo && !st.returnTo.endsWith('(ćwiczenie)')) await openProjectFile(st.returnTo);
    else await newProject();
  } else if (stashedDoc) {
    useProject.getState().loadDoc(stashedDoc);
    stashedDoc = null;
  }
}

/** Zwija / rozwija okienko lekcji. */
export function toggleCollapsed(v?: boolean): void {
  useTutorial.setState((s) => ({ collapsed: v ?? !s.collapsed }));
}

/** „Zrób to za mnie” dla bieżącego kroku. */
export async function runDemo(): Promise<void> {
  const t = useTutorial.getState();
  const step = t.lesson.steps[t.step];
  if (!t.active || !step?.demo) return;
  try {
    await step.demo();
  } catch (err) {
    console.warn('Pokaz kroku', err);
  }
  checkStep();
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
  const d = useDialogs.getState();
  return {
    doc: p.doc,
    base: t.base,
    playing: p.playing,
    playMode: p.playMode,
    selectedChannelId: p.selectedChannelId,
    exported: r !== t.exportMark && !!r?.ok && (!!r.file || !window.beatmaker),
    workspace: p.workspace,
    dialog: d.open,
    drawer: d.drawer,
    drawerTab: d.drawerTab,
    theme: useTheme.getState().current,
    baseTheme: t.baseTheme ?? useTheme.getState().current,
    projectName: p.projectName,
    shownPanels: t.shownPanels,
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
  useProject.subscribe((s, prev) => {
    const req = s.panelRequest;
    if (req && req !== prev.panelRequest && useTutorial.getState().active) useTutorial.setState((t) => ({ shownPanels: [...t.shownPanels, req.id] }));
    checkStep();
  });
  useDialogs.subscribe(() => checkStep());
  useTheme.subscribe(() => checkStep());
  (window as unknown as { __sbTutorial?: unknown }).__sbTutorial = {
    start: (id: string) => startTutorial(true, id),
    state: () => {
      const t = useTutorial.getState();
      return { active: t.active, lesson: t.lesson.id, step: t.step, id: t.lesson.steps[t.step]?.id, n: t.lesson.steps.length, justDone: t.justDone, finished: t.finished };
    },
    demo: () => runDemo(),
    check: () => {
      const t = useTutorial.getState();
      const c = tutorialCtx();
      return { ok: c ? t.lesson.steps[t.step]?.check?.(c) : null, justDone: t.justDone, checking, a: c && JSON.stringify(c.theme.adjust), b: c && JSON.stringify(c.baseTheme.adjust), same: c ? c.theme === c.baseTheme : null };
    },
    next: () => nextStep(),
    lessons: () => LESSONS.map((l) => ({ id: l.id, n: l.steps.length })),
  };
  useExport.subscribe(() => checkStep());
  setInterval(checkStep, 500);
}

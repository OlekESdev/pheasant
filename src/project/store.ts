import { create } from 'zustand';
import type { Command } from './commands';
import { createDefaultProject } from './defaultProject';
import { emptyHistory, execute, redo as redoDoc, sealHistory, undo as undoDoc, type History } from './history';
import type { ProjectDoc } from './types';

// Stan programu: jedyne miejsce, przez które moduły rozmawiają ze sobą.

export type WorkspaceId = 'compose' | 'arrange' | 'mix';

export interface EngineStatus {
  state: 'off' | 'starting' | 'running' | 'suspended' | 'error';
  sampleRate: number;
  /** Opóźnienie wyjścia audio w ms. */
  latencyMs: number;
  /** Ile uderzeń zaplanowano za późno od uruchomienia (powinno być 0). */
  lateEvents: number;
}

export interface ProjectState {
  doc: ProjectDoc;
  history: History;
  selectedChannelId: string | null;
  playing: boolean;
  workspace: WorkspaceId;
  layoutResetCounter: number;
  engine: EngineStatus;

  dispatch: (cmd: Command) => void;
  /** Kończy łączenie zmian (np. po puszczeniu pokrętła). */
  sealHistory: () => void;
  undo: () => void;
  redo: () => void;
  loadDoc: (doc: ProjectDoc) => void;
  selectChannel: (id: string | null) => void;
  setPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  setWorkspace: (id: WorkspaceId) => void;
  requestLayoutReset: () => void;
  setEngineStatus: (status: Partial<EngineStatus>) => void;
}

const initialDoc = createDefaultProject();

export const useProject = create<ProjectState>((set, get) => ({
  doc: initialDoc,
  history: emptyHistory(),
  selectedChannelId: initialDoc.channels[0]?.id ?? null,
  playing: false,
  workspace: 'compose',
  layoutResetCounter: 0,
  engine: { state: 'off', sampleRate: 0, latencyMs: 0, lateEvents: 0 },

  dispatch: (cmd) => {
    const { doc, history, selectedChannelId } = get();
    const res = execute(doc, history, cmd);
    if (res.doc === doc) return;
    const stillThere = selectedChannelId && res.doc.channels.some((c) => c.id === selectedChannelId);
    set({ doc: res.doc, history: res.history, ...(stillThere ? {} : { selectedChannelId: res.doc.channels[0]?.id ?? null }) });
  },
  sealHistory: () => set((s) => ({ history: sealHistory(s.history) })),
  undo: () => {
    const res = undoDoc(get().doc, get().history);
    set({ doc: res.doc, history: res.history });
    get().selectChannel(get().selectedChannelId);
  },
  redo: () => {
    const res = redoDoc(get().doc, get().history);
    set({ doc: res.doc, history: res.history });
    get().selectChannel(get().selectedChannelId);
  },
  loadDoc: (doc) => set({ doc, history: emptyHistory(), selectedChannelId: doc.channels[0]?.id ?? null }),
  selectChannel: (id) => {
    const ok = id !== null && get().doc.channels.some((c) => c.id === id);
    set({ selectedChannelId: ok ? id : (get().doc.channels[0]?.id ?? null) });
  },
  setPlaying: (playing) => set({ playing }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  setWorkspace: (workspace) => set({ workspace }),
  requestLayoutReset: () => set((s) => ({ layoutResetCounter: s.layoutResetCounter + 1 })),
  setEngineStatus: (status) => set((s) => ({ engine: { ...s.engine, ...status } })),
}));

/** Pozycja odtwarzania: osobny, lekki magazyn, bo zmienia się kilkanaście razy na sekundę. */
export interface PlayheadState {
  /** Krok w patternie (0…63) albo −1, gdy stoi. */
  step: number;
}
export const usePlayhead = create<PlayheadState>(() => ({ step: -1 }));

/** Aktywny pattern (wygodny selektor). */
export const selectActivePattern = (s: ProjectState) =>
  s.doc.patterns.find((p) => p.id === s.doc.activePatternId) ?? s.doc.patterns[0]!;

/** Miernik głośności mastera (osobny magazyn, odświeżany ~20 razy na sekundę). */
export interface MeterState {
  peakL: number;
  peakR: number;
  /** Czas (performance.now) ostatniego przesterowania na wejściu limitera. */
  clipAt: number;
}
export const useMeter = create<MeterState>(() => ({ peakL: 0, peakR: 0, clipAt: 0 }));

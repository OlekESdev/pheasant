import { create } from 'zustand';
import type { Command } from './commands';
import { createDefaultProject } from './defaultProject';
import { emptyHistory, execute, redo as redoDoc, sealHistory, undo as undoDoc, type History } from './history';
import type { ChordType } from './theory';
import type { ProjectDoc } from './types';

// Stan programu: jedyne miejsce, przez które moduły rozmawiają ze sobą.

export type WorkspaceId = 'compose' | 'arrange' | 'mix' | 'vocal';

function initialWorkspace(): WorkspaceId {
  try {
    const v = globalThis.localStorage?.getItem('sb.workspace');
    if (v === 'arrange' || v === 'mix' || v === 'vocal') return v;
  } catch {
    // brak pamięci
  }
  return 'compose';
}

export interface EngineStatus {
  state: 'off' | 'starting' | 'running' | 'suspended' | 'error';
  sampleRate: number;
  /** Opóźnienie wyjścia audio w ms. */
  latencyMs: number;
  /** Ile uderzeń zaplanowano za późno od uruchomienia (powinno być 0). */
  lateEvents: number;
}

export type PianoTool = 'draw' | 'roll' | 'slide';

/** Ustawienia narzędzi piano rolla (nie są częścią projektu, nie trafiają do historii). */
export interface PianoRollPrefs {
  tool: PianoTool;
  /** Siatka przyciągania w tickach (12 = 1/16). */
  snap: number;
  chord: ChordType;
  /** Blokada skali. */
  lock: boolean;
  /** Podział rolki w tickach. */
  rollDiv: number;
  /** Długość nowej nuty w tickach. */
  noteLength: number;
}

export type PanelId = 'pianoRoll' | 'sequencer' | 'browser' | 'mixer' | 'playlist' | 'voice' | 'beats';
export type PanelRequest = { id: PanelId; n: number; maximize?: boolean } | null;

export type PlayMode = 'pattern' | 'song';

export interface ProjectState {
  doc: ProjectDoc;
  /** Co gra Play: pojedynczy pattern czy cały utwór z playlisty. */
  playMode: PlayMode;
  /** Nazwa projektu na dysku (null = jeszcze nie zapisany). */
  projectName: string | null;
  /** Wersja dokumentu ostatnio zapisana na dysk (do sprawdzania zmian). */
  savedDoc: ProjectDoc | null;
  /** Ostatni komunikat o pliku (zapisano, błąd…) dla paska stanu. */
  fileStatus: { text: string; at: number; error?: boolean } | null;
  history: History;
  selectedChannelId: string | null;
  playing: boolean;
  workspace: WorkspaceId;
  layoutResetCounter: number;
  engine: EngineStatus;
  piano: PianoRollPrefs;
  /** Oktawa klawiatury komputera (dolny rząd zaczyna się od C tej oktawy). */
  keyboardOctave: number;
  /** Prośba o pokazanie panelu (np. „otwórz piano roll”). */
  panelRequest: PanelRequest;

  dispatch: (cmd: Command) => void;
  /** Kończy łączenie zmian (np. po puszczeniu pokrętła). */
  sealHistory: () => void;
  undo: () => void;
  redo: () => void;
  loadDoc: (doc: ProjectDoc) => void;
  selectChannel: (id: string | null) => void;
  setPlaying: (playing: boolean) => void;
  setPlayMode: (mode: PlayMode) => void;
  setFileState: (state: Partial<Pick<ProjectState, 'projectName' | 'savedDoc' | 'fileStatus'>>) => void;
  /** Wybór patternu do edycji (bez wpisu w historii cofania). */
  setActivePattern: (id: string) => void;
  togglePlaying: () => void;
  setWorkspace: (id: WorkspaceId) => void;
  requestLayoutReset: () => void;
  setEngineStatus: (status: Partial<EngineStatus>) => void;
  setPiano: (prefs: Partial<PianoRollPrefs>) => void;
  setKeyboardOctave: (octave: number) => void;
  showPanel: (id: PanelId) => void;
  /** Powiększa panel na całe okno albo przywraca normalny układ. */
  toggleMaximize: (id: PanelId) => void;
}

const initialDoc = createDefaultProject();

export const useProject = create<ProjectState>((set, get) => ({
  doc: initialDoc,
  playMode: 'pattern',
  projectName: null,
  savedDoc: null,
  fileStatus: null,
  history: emptyHistory(),
  selectedChannelId: initialDoc.channels[0]?.id ?? null,
  playing: false,
  workspace: initialWorkspace(),
  layoutResetCounter: 0,
  engine: { state: 'off', sampleRate: 0, latencyMs: 0, lateEvents: 0 },
  piano: { tool: 'draw', snap: 12, chord: 'none', lock: true, rollDiv: 6, noteLength: 12 },
  keyboardOctave: 3,
  panelRequest: null,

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
  setPlayMode: (playMode) => set({ playMode }),
  setFileState: (state) => set(state),
  setActivePattern: (id) => {
    const { doc } = get();
    if (doc.activePatternId === id || !doc.patterns.some((p) => p.id === id)) return;
    set({ doc: { ...doc, activePatternId: id } });
  },
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  setWorkspace: (workspace) => {
    try {
      localStorage.setItem('sb.workspace', workspace);
    } catch {
      // brak pamięci
    }
    set({ workspace });
  },
  requestLayoutReset: () => set((s) => ({ layoutResetCounter: s.layoutResetCounter + 1 })),
  setEngineStatus: (status) => set((s) => ({ engine: { ...s.engine, ...status } })),
  setPiano: (prefs) => set((s) => ({ piano: { ...s.piano, ...prefs } })),
  setKeyboardOctave: (octave) => set({ keyboardOctave: Math.max(0, Math.min(7, Math.round(octave))) }),
  showPanel: (id) => set((s) => ({ panelRequest: { id, n: (s.panelRequest?.n ?? 0) + 1 } })),
  toggleMaximize: (id) => set((s) => ({ panelRequest: { id, n: (s.panelRequest?.n ?? 0) + 1, maximize: true } })),
}));

/** Pozycja odtwarzania: osobny, lekki magazyn, bo zmienia się kilkanaście razy na sekundę. */
export interface PlayheadState {
  /** Krok w edytowanym patternie (0…63) albo −1, gdy stoi lub ten pattern teraz nie gra. */
  step: number;
  /** Krok utworu w trybie „Utwór” (−1 gdy stoi). */
  songStep: number;
}
export const usePlayhead = create<PlayheadState>(() => ({ step: -1, songStep: -1 }));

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

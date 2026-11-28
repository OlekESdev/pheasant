import { create } from 'zustand';
import { useExport } from '../../export/exporter';
import { nextTip, progFor, tipCommands, type TipId } from '../../library/assist';
import { pl } from '../../locale/pl';
import type { Command } from '../../project/commands';
import { useProject, type PanelId } from '../../project/store';
import { startTutorial } from '../../tutorial/tutorial';
import { useDialogs } from '../file/dialogs';

// Stan okna „Gotowe pomysły” i asystenta „Co dalej?”.

export type IdeasTab = 'melody' | 'chords' | 'bass' | 'groove' | 'song';

interface IdeasState {
  tab: IdeasTab;
  /** Ostatnio użyta progresja — akordy, melodia i bas trzymają się tej samej. */
  prog: string | null;
  coachOn: boolean;
  skipped: TipId[];
  /** Krótki komunikat po akcji asystenta. */
  flash: string | null;
}

const KEY = 'sb.ideas';

function load(): Pick<IdeasState, 'prog' | 'coachOn'> {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as { prog?: unknown; coachOn?: unknown };
    return { prog: typeof raw.prog === 'string' ? raw.prog : null, coachOn: raw.coachOn !== false };
  } catch {
    return { prog: null, coachOn: true };
  }
}

export const useIdeas = create<IdeasState>(() => ({ tab: 'melody', skipped: [], flash: null, ...load() }));

function persist(): void {
  const { prog, coachOn } = useIdeas.getState();
  try {
    localStorage.setItem(KEY, JSON.stringify({ prog, coachOn }));
  } catch {
    // brak pamięci
  }
}

export function setIdeasProg(prog: string | null): void {
  useIdeas.setState({ prog });
  persist();
}

export function toggleCoach(on?: boolean): void {
  useIdeas.setState((s) => ({ coachOn: on ?? !s.coachOn, skipped: [] }));
  persist();
}

export function openIdeas(tab?: IdeasTab): void {
  if (tab) useIdeas.setState({ tab });
  useDialogs.getState().show('ideas');
}

export function runCommands(cmds: readonly Command[]): void {
  const st = useProject.getState();
  for (const c of cmds) st.dispatch(c);
  st.sealHistory();
}

export function playPattern(): void {
  const st = useProject.getState();
  if (st.playMode !== 'pattern') st.setPlayMode('pattern');
  if (!st.playing) st.setPlaying(true);
}

let flashTimer: ReturnType<typeof setTimeout> | null = null;
export function flash(text: string): void {
  useIdeas.setState({ flash: text });
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => useIdeas.setState({ flash: null }), 9000);
}

export function currentTip(): TipId {
  const exported = !!useExport.getState().result?.ok;
  return nextTip(useProject.getState().doc, exported, new Set(useIdeas.getState().skipped));
}

/** Wykonuje krok asystenta („Zrób to za mnie”). */
export function runTip(tip: TipId): void {
  const st = useProject.getState();
  const prog = progFor(st.doc, useIdeas.getState().prog);
  const cmds = tipCommands(st.doc, tip, prog);
  if (cmds.length) {
    setIdeasProg(prog);
    runCommands(cmds);
    flash(pl.coach.done(pl.coach.tips[tip]!.done));
    if (tip === 'arrange') {
      st.setPlaying(false);
      st.setPlayMode('song');
      st.setWorkspace('arrange');
    } else playPattern();
    return;
  }
  if (tip === 'vocal') st.setWorkspace('vocal');
  else if (tip === 'export') useDialogs.getState().show('export');
  else if (tip === 'done') useDialogs.getState().show('new');
}

export function skipTip(tip: TipId): void {
  useIdeas.setState((s) => ({ skipped: [...s.skipped, tip], flash: null }));
}

const PANELS: Record<string, PanelId> = { beats: 'beats', sequencer: 'sequencer', pianoRoll: 'pianoRoll', browser: 'browser', mixer: 'mixer', playlist: 'playlist' };
const SPOT: Record<string, string> = { sequencer: '.seq', pianoRoll: '.piano', browser: '.browser', mixer: '.mixer', playlist: '.playlist', voice: '.voice', bpm: '.bpm', beats: '.beats' };

/** „Pokaż mi” z okna „Jak to zrobić?”: otwiera właściwe miejsce i na chwilę je podświetla. */
export function goTo(where: string): void {
  const st = useProject.getState();
  const dialogs = useDialogs.getState();
  dialogs.show(null);
  if (where === 'new' || where === 'export' || where === 'glossary') dialogs.show(where);
  else if (where === 'beats') st.showPanel('beats');
  else if (where === 'ideas') openIdeas();
  else if (where === 'ideasSong') openIdeas('song');
  else if (where === 'lesson') void startTutorial();
  else if (where === 'voice') st.setWorkspace('vocal');
  else if (PANELS[where]) st.showPanel(PANELS[where]!);
  const sel = SPOT[where];
  if (!sel) return;
  setTimeout(() => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return;
    el.classList.add('sb-flash');
    setTimeout(() => el.classList.remove('sb-flash'), 2200);
  }, 250);
}

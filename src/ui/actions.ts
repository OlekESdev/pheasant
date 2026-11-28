import { openIdeas, runTip, toggleCoach } from './ideas/ideasState';
import { create } from 'zustand';
import { pl } from '../locale/pl';
import { useProject, type WorkspaceId } from '../project/store';
import { setActiveTheme, randomTheme } from '../theme/themeStore';
import { startTutorial } from '../tutorial/tutorial';
import { saveCommand, useDialogs } from './file/dialogs';
import { importBeatCommand } from './file/importBeatAction';
import { ACTION_IDS, comboIndex, DEFAULT_BINDINGS, mergeBindings, type ActionId, type Bindings } from './keys';

// Wszystkie polecenia programu w jednym miejscu: skróty klawiszowe i paleta poleceń korzystają z tej samej listy.

export interface ActionDef {
  id: ActionId;
  label: string;
  group: string;
  /** Dodatkowe słowa do wyszukiwania w palecie. */
  keywords: string;
  run: () => void;
}

const ws = (id: WorkspaceId) => () => useProject.getState().setWorkspace(id);
const files = () => !!window.beatmaker?.projects;

const RUN: Record<ActionId, { group: string; keywords: string; run: () => void }> = {
  playStop: { group: 'transport', keywords: 'play stop graj start spacja', run: () => useProject.getState().togglePlaying() },
  modeToggle: {
    group: 'transport',
    keywords: 'pattern utwór song tryb',
    run: () => {
      const s = useProject.getState();
      s.setPlayMode(s.playMode === 'song' ? 'pattern' : 'song');
    },
  },
  undo: { group: 'edit', keywords: 'cofnij undo', run: () => useProject.getState().undo() },
  redo: { group: 'edit', keywords: 'ponów redo', run: () => useProject.getState().redo() },
  newProject: { group: 'file', keywords: 'nowy pusty projekt szablon trap drill boom bap lo-fi', run: () => useDialogs.getState().show('new') },
  open: { group: 'file', keywords: 'otwórz wczytaj projekt moje bity biblioteka lista', run: () => files() && useProject.getState().showPanel('beats') },
  save: { group: 'file', keywords: 'zapisz save', run: saveCommand },
  saveAs: { group: 'file', keywords: 'zapisz jako nazwa', run: () => files() && useDialogs.getState().show('saveAs') },
  export: { group: 'file', keywords: 'eksport wav stems stemy plik render', run: () => useDialogs.getState().show('export') },
  palette: { group: 'view', keywords: 'polecenia szukaj', run: () => useDialogs.getState().show('palette') },
  settings: { group: 'view', keywords: 'ustawienia motyw kolory skróty klawisze', run: () => useDialogs.getState().toggleDrawer() },
  workspaceCompose: { group: 'view', keywords: 'compose komponowanie układ', run: ws('compose') },
  workspaceArrange: { group: 'view', keywords: 'arrange aranżacja playlista układ', run: ws('arrange') },
  workspaceMix: { group: 'view', keywords: 'mix miks mixer układ', run: ws('mix') },
  workspaceVocal: { group: 'view', keywords: 'vocal wokal nagrywanie mikrofon voice studio układ', run: ws('vocal') },
  resetLayout: { group: 'view', keywords: 'reset widok układ paneli', run: () => useProject.getState().requestLayoutReset() },
  showPlaylist: { group: 'view', keywords: 'playlist playlista aranżacja', run: () => useProject.getState().showPanel('playlist') },
  showSequencer: { group: 'view', keywords: 'step sequencer perkusja kroki', run: () => useProject.getState().showPanel('sequencer') },
  showPianoRoll: { group: 'view', keywords: 'piano roll nuty melodia', run: () => useProject.getState().showPanel('pianoRoll') },
  showBrowser: { group: 'view', keywords: 'przeglądarka dźwięki sample', run: () => useProject.getState().showPanel('browser') },
  showMixer: { group: 'view', keywords: 'mixer mikser głośność', run: () => useProject.getState().showPanel('mixer') },
  showVoice: { group: 'view', keywords: 'voice studio wokal nagrywanie mikrofon autotune strojenie', run: () => useProject.getState().showPanel('voice') },
  themeGraphite: { group: 'theme', keywords: 'motyw graphite ciemny', run: () => setActiveTheme('graphite') },
  themeFlat: { group: 'theme', keywords: 'motyw flat szary płaski', run: () => setActiveTheme('flat') },
  themeGlass: { group: 'theme', keywords: 'motyw glass szkło rozmycie', run: () => setActiveTheme('glass') },
  lesson: { group: 'help', keywords: 'lekcja samouczek pierwszy bit nauka pomoc', run: () => void startTutorial(false, 'first-beat') },
  learn: { group: 'help', keywords: 'centrum nauki lekcje samouczek tutorial kurs nauka', run: () => useDialogs.getState().show('learn') },
  randomLook: { group: 'theme', keywords: 'losuj wygląd kolory paleta motyw losowy', run: () => randomTheme(pl.settings.randomLabel) },
  importBeat: { group: 'file', keywords: 'import midi mid flp fl studio bit nuty', run: () => void importBeatCommand() },
  trash: { group: 'file', keywords: 'kosz przywróć usunięte', run: () => useDialogs.getState().show('trash') },
  cc0Import: { group: 'file', keywords: 'cc0 import biblioteka sample freesound licencja', run: () => useDialogs.getState().show('cc0') },
  ideas: { group: 'help', keywords: 'gotowe pomysły melodia akordy bas 808 rytm wstaw za mnie generator', run: () => openIdeas() },
  arrangeSong: { group: 'help', keywords: 'ułóż utwór za mnie aranżacja intro zwrotka refren playlista', run: () => runTip('arrange') },
  howTo: { group: 'help', keywords: 'jak to zrobić pomoc pytania faq poradnik', run: () => useDialogs.getState().show('howto') },
  coach: { group: 'help', keywords: 'asystent podpowiedzi co dalej pomoc pokaż ukryj', run: () => toggleCoach() },
  glossary: { group: 'help', keywords: 'słowniczek pojęcia co to znaczy pomoc', run: () => useDialogs.getState().show('glossary') },
};

export function getActions(): ActionDef[] {
  return ACTION_IDS.map((id) => ({ id, label: pl.actions[id] ?? id, ...RUN[id] }));
}

export function runAction(id: ActionId): void {
  RUN[id].run();
}

// ---------- Skróty (plik skroty.json) ----------

export const useHotkeys = create<{ bindings: Bindings; index: Map<string, ActionId> }>(() => ({
  bindings: DEFAULT_BINDINGS,
  index: comboIndex(DEFAULT_BINDINGS),
}));

export function setBindings(bindings: Bindings): void {
  useHotkeys.setState({ bindings, index: comboIndex(bindings) });
  const api = window.beatmaker?.settings;
  const text = JSON.stringify({ version: 1, bindings }, null, 2);
  try {
    localStorage.setItem('sb.hotkeys', text);
  } catch {
    // brak pamięci
  }
  if (api) void api.write('skroty', text).catch((err) => console.warn('Zapis skrótów', err));
}

export async function loadHotkeys(): Promise<void> {
  let raw: string | null = null;
  try {
    raw = (await window.beatmaker?.settings.read('skroty')) ?? localStorage.getItem('sb.hotkeys');
  } catch {
    raw = null;
  }
  if (!raw) return;
  try {
    const bindings = mergeBindings(JSON.parse(raw));
    useHotkeys.setState({ bindings, index: comboIndex(bindings) });
  } catch {
    console.warn('Uszkodzony plik skrótów — używam domyślnych');
  }
}

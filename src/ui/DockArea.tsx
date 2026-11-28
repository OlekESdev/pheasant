import { createDockview, type DockviewApi, type IContentRenderer } from 'dockview';
import { useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { pl } from '../locale/pl';
import { useProject, type PanelId, type WorkspaceId } from '../project/store';
import { browserStorage, clearLayout, loadLayout, saveLayout } from './layoutStorage';
import { isPanelId } from './panels';
import { Placeholder } from './Placeholder';
import { Playlist } from './playlist/Playlist';
import { SoundBrowser } from './browser/SoundBrowser';
import { StepSequencer } from './sequencer/StepSequencer';
import { PianoRoll } from './pianoroll/PianoRoll';
import { MixerPanel } from './mixer/MixerPanel';
import { VoiceStudio } from './voice/VoiceStudio';
import { HINT_PANELS } from '../library/hints';
import { PanelHint } from './hints/PanelHint';
import { BeatLibrary } from './beats/BeatLibrary';

/** Treść panelu: osobny korzeń React wewnątrz elementu dostarczonego przez dockview. */
class ReactPanel implements IContentRenderer {
  readonly element: HTMLElement;
  private root: Root | null = null;

  constructor(private readonly name: string) {
    this.element = document.createElement('div');
    this.element.className = 'panel-shell';
  }

  init(): void {
    this.root = createRoot(this.element);
    const content =
      this.name === 'browser' ? <SoundBrowser /> : this.name === 'sequencer' ? <StepSequencer /> : this.name === 'pianoRoll' ? <PianoRoll /> : this.name === 'mixer' ? <MixerPanel /> : this.name === 'playlist' ? <Playlist /> : this.name === 'voice' ? <VoiceStudio /> : this.name === 'beats' ? <BeatLibrary /> : isPanelId(this.name) ? <Placeholder panelId={this.name} /> : null;
    this.root.render(
      <>
        <div className="panel-content">{content}</div>
        {HINT_PANELS.includes(this.name) && <PanelHint panel={this.name} />}
      </>,
    );
  }

  dispose(): void {
    const root = this.root;
    this.root = null;
    // Odmontowanie po bieżącej klatce, żeby nie przerywać renderowania Reacta.
    queueMicrotask(() => root?.unmount());
  }
}

type PanelSpec = { id: PanelId; position?: { referencePanel: PanelId; direction: 'left' | 'right' | 'above' | 'below' | 'within' }; width?: number; height?: number; inactive?: boolean };

/** Domyślne układy przestrzeni roboczych: Compose (perkusja i nuty), Arrange (playlista), Mix (mikser). */
const DEFAULT_LAYOUTS: Record<WorkspaceId, PanelSpec[]> = {
  compose: [
    { id: 'sequencer' },
    { id: 'browser', position: { referencePanel: 'sequencer', direction: 'left' }, width: 280 },
    { id: 'beats', position: { referencePanel: 'browser', direction: 'within' }, inactive: true },
    { id: 'pianoRoll', position: { referencePanel: 'sequencer', direction: 'below' }, height: 320 },
    { id: 'playlist', position: { referencePanel: 'pianoRoll', direction: 'within' }, inactive: true },
    { id: 'mixer', position: { referencePanel: 'pianoRoll', direction: 'within' }, inactive: true },
    { id: 'voice', position: { referencePanel: 'pianoRoll', direction: 'within' }, inactive: true },
  ],
  arrange: [
    { id: 'playlist' },
    { id: 'browser', position: { referencePanel: 'playlist', direction: 'left' }, width: 260 },
    { id: 'beats', position: { referencePanel: 'browser', direction: 'within' }, inactive: true },
    { id: 'sequencer', position: { referencePanel: 'playlist', direction: 'below' }, height: 300 },
    { id: 'pianoRoll', position: { referencePanel: 'sequencer', direction: 'within' }, inactive: true },
    { id: 'mixer', position: { referencePanel: 'sequencer', direction: 'within' }, inactive: true },
    { id: 'voice', position: { referencePanel: 'sequencer', direction: 'within' }, inactive: true },
  ],
  mix: [
    { id: 'mixer' },
    { id: 'browser', position: { referencePanel: 'mixer', direction: 'left' }, width: 240 },
    { id: 'beats', position: { referencePanel: 'browser', direction: 'within' }, inactive: true },
    { id: 'sequencer', position: { referencePanel: 'mixer', direction: 'below' }, height: 260 },
    { id: 'playlist', position: { referencePanel: 'sequencer', direction: 'within' }, inactive: true },
    { id: 'pianoRoll', position: { referencePanel: 'sequencer', direction: 'within' }, inactive: true },
    { id: 'voice', position: { referencePanel: 'sequencer', direction: 'within' }, inactive: true },
  ],
  vocal: [
    { id: 'voice' },
    { id: 'browser', position: { referencePanel: 'voice', direction: 'left' }, width: 240 },
    { id: 'beats', position: { referencePanel: 'browser', direction: 'within' }, inactive: true },
    { id: 'playlist', position: { referencePanel: 'voice', direction: 'below' }, height: 240 },
    { id: 'sequencer', position: { referencePanel: 'playlist', direction: 'within' }, inactive: true },
    { id: 'mixer', position: { referencePanel: 'playlist', direction: 'within' }, inactive: true },
    { id: 'pianoRoll', position: { referencePanel: 'playlist', direction: 'within' }, inactive: true },
  ],
};

/** Starsze zapisane układy nie znają nowych paneli (np. Voice Studio) — dokładamy je jako zakładki. */
function addMissingPanels(api: DockviewApi, workspace: WorkspaceId): void {
  for (const p of DEFAULT_LAYOUTS[workspace]) {
    if (api.getPanel(p.id)) continue;
    const preferred = p.position && 'referencePanel' in p.position ? (p.position.referencePanel as string) : null;
    const ref = preferred && api.getPanel(preferred) ? preferred : DEFAULT_LAYOUTS[workspace].map((x) => x.id).find((id) => id !== p.id && api.getPanel(id));
    api.addPanel({
      id: p.id,
      component: p.id,
      title: pl.panels[p.id].title,
      ...(ref ? { position: { referencePanel: ref, direction: 'within' as const } } : {}),
      inactive: true,
    });
  }
}

function buildDefaultLayout(api: DockviewApi, workspace: WorkspaceId): void {
  api.clear();
  for (const p of DEFAULT_LAYOUTS[workspace]) {
    api.addPanel({
      id: p.id,
      component: p.id,
      title: pl.panels[p.id].title,
      ...(p.position ? { position: p.position } : {}),
      ...(p.width ? { initialWidth: p.width } : {}),
      ...(p.height ? { initialHeight: p.height } : {}),
      ...(p.inactive ? { inactive: true } : {}),
    });
  }
}

function loadWorkspace(api: DockviewApi, workspace: WorkspaceId): void {
  const storage = browserStorage();
  const saved = loadLayout(storage, workspace);
  if (saved) {
    try {
      api.fromJSON(saved as Parameters<DockviewApi['fromJSON']>[0]);
      addMissingPanels(api, workspace);
      return;
    } catch {
      clearLayout(storage, workspace);
    }
  }
  buildDefaultLayout(api, workspace);
}

export function DockArea() {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<DockviewApi | null>(null);
  const resetCounter = useProject((s) => s.layoutResetCounter);
  const workspace = useProject((s) => s.workspace);
  const wsRef = useRef<WorkspaceId>(workspace);
  const loading = useRef(false);
  const panelRequest = useProject((s) => s.panelRequest);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const storage = browserStorage();

    const api = createDockview(host, {
      createComponent: ({ name }) => new ReactPanel(name),
      disableFloatingGroups: true,
      theme: { name: 'beatmaker', className: 'dockview-theme-dark', gap: 4 },
    });
    apiRef.current = api;

    loading.current = true;
    loadWorkspace(api, wsRef.current);
    loading.current = false;

    const sub = api.onDidLayoutChange(() => {
      if (!loading.current) saveLayout(storage, api.toJSON(), wsRef.current);
    });

    return () => {
      sub.dispose();
      api.dispose();
      apiRef.current = null;
    };
  }, []);

  // Zmiana przestrzeni roboczej: bieżący układ jest już zapisany, wczytaj układ nowej.
  useEffect(() => {
    const api = apiRef.current;
    if (!api || wsRef.current === workspace) return;
    saveLayout(browserStorage(), api.toJSON(), wsRef.current);
    wsRef.current = workspace;
    loading.current = true;
    loadWorkspace(api, workspace);
    loading.current = false;
    saveLayout(browserStorage(), api.toJSON(), workspace);
  }, [workspace]);

  useEffect(() => {
    if (resetCounter === 0 || !apiRef.current) return;
    clearLayout(browserStorage(), wsRef.current);
    loading.current = true;
    buildDefaultLayout(apiRef.current, wsRef.current);
    loading.current = false;
  }, [resetCounter]);

  // „Otwórz piano roll” itp.: pokaż wskazany panel.
  useEffect(() => {
    if (!panelRequest || !apiRef.current) return;
    const panel = apiRef.current.getPanel(panelRequest.id);
    if (!panel) return;
    if (panelRequest.maximize) {
      if (panel.api.isMaximized()) panel.api.exitMaximized();
      else panel.api.maximize();
    } else panel.api.setActive();
  }, [panelRequest]);

  return <div ref={hostRef} className="dock-area bm-dock" />;
}

import { createDockview, type DockviewApi, type DockviewGroupPanel, type IContentRenderer, type IGroupHeaderProps, type IHeaderActionsRenderer } from 'dockview';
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

/**
 * Przyciski w rogu każdej grupy okienek: wyjmij jako pływające okno / przypnij z powrotem oraz powiększ.
 * Zwykły DOM (bez Reacta), bo dockview tworzy je sam przy każdej grupie.
 */
class GroupActions implements IHeaderActionsRenderer {
  readonly element: HTMLElement;
  private readonly floatBtn: HTMLButtonElement;
  private readonly maxBtn: HTMLButtonElement;
  private subs: { dispose(): void }[] = [];
  private props: IGroupHeaderProps | null = null;

  constructor(private readonly group: DockviewGroupPanel) {
    this.element = document.createElement('div');
    this.element.className = 'dock-actions';
    this.floatBtn = this.button(() => this.toggleFloat());
    this.maxBtn = this.button(() => this.toggleMax());
    this.element.append(this.floatBtn, this.maxBtn);
  }

  private button(run: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dock-actions__btn';
    // pointerdown nie może zaczynać przeciągania karty
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      run();
    });
    return b;
  }

  init(props: IGroupHeaderProps): void {
    this.props = props;
    this.subs.push(props.api.onDidLocationChange(() => this.refresh()));
    this.subs.push(props.containerApi.onDidMaximizedGroupChange(() => this.refresh()));
    this.refresh();
  }

  private floating(): boolean {
    return this.props?.api.location.type === 'floating';
  }

  private refresh(): void {
    const floating = this.floating();
    this.floatBtn.textContent = floating ? '⊟' : '⧉';
    this.floatBtn.title = floating ? pl.dock.dock : pl.dock.float;
    this.floatBtn.setAttribute('aria-label', this.floatBtn.title);
    const max = !!this.props?.api.isMaximized();
    this.maxBtn.hidden = floating;
    this.maxBtn.textContent = max ? '⤡' : '⤢';
    this.maxBtn.title = max ? pl.dock.restore : pl.dock.maximize;
    this.maxBtn.setAttribute('aria-label', this.maxBtn.title);
  }

  private toggleFloat(): void {
    const p = this.props;
    if (!p) return;
    if (this.floating()) {
      p.api.moveTo({ position: 'right' });
      return;
    }
    if (p.api.isMaximized()) p.api.exitMaximized();
    const host = p.containerApi.width;
    const width = Math.min(720, Math.max(360, Math.round(host * 0.45)));
    const height = Math.min(480, Math.max(260, Math.round(p.containerApi.height * 0.55)));
    p.containerApi.addFloatingGroup(this.group, { width, height, x: Math.max(20, Math.round((host - width) / 2)), y: 60 });
  }

  private toggleMax(): void {
    const p = this.props;
    if (!p) return;
    if (p.api.isMaximized()) p.api.exitMaximized();
    else p.api.maximize();
  }

  dispose(): void {
    for (const s of this.subs) s.dispose();
    this.subs = [];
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
      floatingGroupBounds: 'boundedWithinViewport',
      createRightHeaderActionComponent: (group) => new GroupActions(group),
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

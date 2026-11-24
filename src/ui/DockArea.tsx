import { createDockview, type DockviewApi, type IContentRenderer } from 'dockview';
import { useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { pl } from '../locale/pl';
import { useProject } from '../project/store';
import { browserStorage, clearLayout, loadLayout, saveLayout } from './layoutStorage';
import { isPanelId } from './panels';
import { Placeholder } from './Placeholder';
import { Playlist } from './playlist/Playlist';
import { SoundBrowser } from './browser/SoundBrowser';
import { StepSequencer } from './sequencer/StepSequencer';
import { PianoRoll } from './pianoroll/PianoRoll';
import { MixerPanel } from './mixer/MixerPanel';

/** Treść panelu: osobny korzeń React wewnątrz elementu dostarczonego przez dockview. */
class ReactPanel implements IContentRenderer {
  readonly element: HTMLElement;
  private root: Root | null = null;

  constructor(private readonly name: string) {
    this.element = document.createElement('div');
    this.element.className = 'panel-content';
  }

  init(): void {
    this.root = createRoot(this.element);
    const content =
      this.name === 'browser' ? <SoundBrowser /> : this.name === 'sequencer' ? <StepSequencer /> : this.name === 'pianoRoll' ? <PianoRoll /> : this.name === 'mixer' ? <MixerPanel /> : this.name === 'playlist' ? <Playlist /> : isPanelId(this.name) ? <Placeholder panelId={this.name} /> : null;
    this.root.render(content);
  }

  dispose(): void {
    const root = this.root;
    this.root = null;
    // Odmontowanie po bieżącej klatce, żeby nie przerywać renderowania Reacta.
    queueMicrotask(() => root?.unmount());
  }
}

function buildDefaultLayout(api: DockviewApi): void {
  api.clear();
  api.addPanel({ id: 'sequencer', component: 'sequencer', title: pl.panels.sequencer.title });
  api.addPanel({
    id: 'browser',
    component: 'browser',
    title: pl.panels.browser.title,
    position: { referencePanel: 'sequencer', direction: 'left' },
    initialWidth: 280,
  });
  api.addPanel({
    id: 'pianoRoll',
    component: 'pianoRoll',
    title: pl.panels.pianoRoll.title,
    position: { referencePanel: 'sequencer', direction: 'below' },
    initialHeight: 320,
  });
  api.addPanel({
    id: 'playlist',
    component: 'playlist',
    title: pl.panels.playlist.title,
    position: { referencePanel: 'pianoRoll', direction: 'within' },
    inactive: true,
  });
  api.addPanel({
    id: 'mixer',
    component: 'mixer',
    title: pl.panels.mixer.title,
    position: { referencePanel: 'pianoRoll', direction: 'within' },
    inactive: true,
  });
}

export function DockArea() {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<DockviewApi | null>(null);
  const resetCounter = useProject((s) => s.layoutResetCounter);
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

    const saved = loadLayout(storage);
    if (saved) {
      try {
        api.fromJSON(saved as Parameters<DockviewApi['fromJSON']>[0]);
      } catch {
        clearLayout(storage);
        buildDefaultLayout(api);
      }
    } else {
      buildDefaultLayout(api);
    }

    const sub = api.onDidLayoutChange(() => saveLayout(storage, api.toJSON()));

    return () => {
      sub.dispose();
      api.dispose();
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (resetCounter === 0 || !apiRef.current) return;
    clearLayout(browserStorage());
    buildDefaultLayout(apiRef.current);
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

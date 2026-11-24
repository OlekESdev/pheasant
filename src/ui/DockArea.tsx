import { createDockview, type DockviewApi, type IContentRenderer } from 'dockview';
import { useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { pl } from '../locale/pl';
import { useProject } from '../project/store';
import { browserStorage, clearLayout, loadLayout, saveLayout } from './layoutStorage';
import { isPanelId } from './panels';
import { Placeholder } from './Placeholder';
import { SoundBrowser } from './browser/SoundBrowser';
import { StepSequencer } from './sequencer/StepSequencer';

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
      this.name === 'browser' ? <SoundBrowser /> : this.name === 'sequencer' ? <StepSequencer /> : isPanelId(this.name) ? <Placeholder panelId={this.name} /> : null;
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
    id: 'pianoRoll',
    component: 'pianoRoll',
    title: pl.panels.pianoRoll.title,
    position: { referencePanel: 'sequencer', direction: 'within' },
    inactive: true,
  });
  api.addPanel({
    id: 'browser',
    component: 'browser',
    title: pl.panels.browser.title,
    position: { referencePanel: 'sequencer', direction: 'left' },
    initialWidth: 280,
  });
  api.addPanel({
    id: 'playlist',
    component: 'playlist',
    title: pl.panels.playlist.title,
    position: { referencePanel: 'sequencer', direction: 'below' },
    initialHeight: 200,
  });
  api.addPanel({
    id: 'mixer',
    component: 'mixer',
    title: pl.panels.mixer.title,
    position: { referencePanel: 'playlist', direction: 'within' },
    inactive: true,
  });
}

export function DockArea() {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<DockviewApi | null>(null);
  const resetCounter = useProject((s) => s.layoutResetCounter);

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

  return <div ref={hostRef} className="dock-area bm-dock" />;
}

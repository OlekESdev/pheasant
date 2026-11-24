import 'dockview/dist/styles/dockview.css';
import './ui/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startEngine } from './engine/engine';
import { startAutosave } from './project/files';
import { loadProject, saveProject } from './project/persistence';
import { useProject } from './project/store';
import { applyTheme } from './theme/applyTheme';
import graphite from './theme/themes/graphite.json';
import type { ThemeFile } from './theme/types';
import { installHotkeys } from './ui/hotkeys';
import { browserStorage } from './ui/layoutStorage';

applyTheme(graphite as ThemeFile);

// Wczytanie ostatniego bitu i autozapis co chwilę po każdej zmianie.
const storage = browserStorage();
const saved = loadProject(storage);
if (saved) useProject.getState().loadDoc(saved);
let saveTimer: ReturnType<typeof setTimeout> | null = null;
useProject.subscribe((s, prev) => {
  if (s.doc === prev.doc) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveProject(storage, useProject.getState().doc), 800);
});
window.addEventListener('beforeunload', () => saveProject(storage, useProject.getState().doc));

installHotkeys();
startEngine();
startAutosave();

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

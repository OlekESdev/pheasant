import 'dockview/dist/styles/dockview.css';
import './ui/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme } from './theme/applyTheme';
import graphite from './theme/themes/graphite.json';
import type { ThemeFile } from './theme/types';

applyTheme(graphite as ThemeFile);

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

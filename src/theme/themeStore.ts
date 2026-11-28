import { create } from 'zustand';
import { applyAdjust, cleanAdjust, defaultAdjust } from './adjust';
import { applyPalette, randomPalette, type Palette } from './palettes';
import { applyTheme } from './applyTheme';
import flat from './themes/flat.json';
import glass from './themes/glass.json';
import graphite from './themes/graphite.json';
import type { ThemeAdjust, ThemeFile } from './types';
import { validateTheme } from './validate';

// Motywy: trzy fabryczne (wbudowane, nie da się ich zepsuć) + własne pliki w Dokumenty\Słuchaj Bażancie\Motywy.
// Edycja motywu fabrycznego tworzy jego kopię „(własny)”, którą zapisujemy do pliku po każdej zmianie.

export const FACTORY_THEMES: readonly ThemeFile[] = [graphite, flat, glass] as ThemeFile[];
const CACHE_KEY = 'sb.theme.cache';
const SAVE_DELAY = 350;

export interface ThemeState {
  /** Własne motywy wczytane z plików. */
  user: ThemeFile[];
  current: ThemeFile;
  /** Rośnie przy każdej zmianie — widoki canvas przerysowują się z nowymi kolorami. */
  version: number;
}

function cached(): ThemeFile {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return validateTheme(JSON.parse(raw), FACTORY_THEMES) ?? FACTORY_THEMES[0]!;
  } catch {
    // brak pamięci
  }
  return FACTORY_THEMES[0]!;
}

export const useTheme = create<ThemeState>(() => ({ user: [], current: FACTORY_THEMES[0]!, version: 0 }));

export function isFactory(id: string): boolean {
  return FACTORY_THEMES.some((f) => f.id === id);
}

export function factoryFor(t: ThemeFile): ThemeFile {
  return FACTORY_THEMES.find((f) => f.id === (t.base ?? t.id)) ?? FACTORY_THEMES[0]!;
}

export function allThemes(): ThemeFile[] {
  return [...FACTORY_THEMES, ...useTheme.getState().user];
}

export function currentAdjust(): ThemeAdjust {
  const t = useTheme.getState().current;
  return cleanAdjust(t.adjust, factoryFor(t));
}

/** Ustawienia, których nie da się zapisać w samych tokenach (animacje, tło, poświata). */
function applyExtras(theme: ThemeFile): void {
  const a = cleanAdjust(theme.adjust, factoryFor(theme));
  const root = document.documentElement;
  root.dataset['anim'] = a.anim;
  root.dataset['backdrop'] = a.backdrop;
  root.dataset['stepShape'] = a.stepShape;
  root.style.setProperty('--x-glow', String(a.glow));
  root.style.setProperty('--x-panel-alpha', String(a.panelAlpha));
  root.style.setProperty('--x-speed', String(a.speed));
}

function apply(theme: ThemeFile): void {
  applyTheme(theme);
  applyExtras(theme);
  useTheme.setState((s) => ({ current: theme, version: s.version + 1 }));
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(theme));
  } catch {
    // brak pamięci
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSave(theme: ThemeFile): void {
  const api = window.beatmaker?.themes;
  if (!api) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void api.save(theme.id, JSON.stringify(theme, null, 2)).catch((err) => console.warn('Zapis motywu', err));
  }, SAVE_DELAY);
}

async function saveActiveId(id: string): Promise<void> {
  const api = window.beatmaker?.settings;
  if (!api) return;
  try {
    const raw = await api.read('ustawienia');
    const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    await api.write('ustawienia', JSON.stringify({ ...data, theme: id }, null, 2));
  } catch (err) {
    console.warn('Zapis ustawień', err);
  }
}

export function setActiveTheme(id: string): void {
  const t = allThemes().find((x) => x.id === id);
  if (!t || t.id === useTheme.getState().current.id) return;
  undoSnapshot = null;
  useThemeUndo.setState({ label: null });
  apply(t);
  void saveActiveId(t.id);
}

function uniqueId(base: string): string {
  const ids = new Set(allThemes().map((t) => t.id));
  if (!ids.has(base)) return base;
  for (let i = 2; ; i++) if (!ids.has(`${base}-${i}`)) return `${base}-${i}`;
}

/**
 * Zmienia bieżący motyw. Motyw fabryczny najpierw dostaje kopię (fabryczny zostaje nietknięty).
 * Zmiana jest widoczna od razu, a plik zapisuje się chwilę później.
 */
export function editTheme(fn: (t: ThemeFile, factory: ThemeFile) => ThemeFile): void {
  let cur = useTheme.getState().current;
  const factory = factoryFor(cur);
  if (isFactory(cur.id)) {
    const id = uniqueId(`${cur.id}-wlasny`);
    const n = id.match(/-(\d+)$/)?.[1];
    cur = { ...structuredClone(cur), id, name: `${cur.name} (własny${n ? ` ${n}` : ''})`, base: factory.id };
    void saveActiveId(id);
  }
  const next = fn(cur, factory);
  const user = [...useTheme.getState().user.filter((u) => u.id !== next.id), next];
  useTheme.setState({ user });
  apply(next);
  scheduleSave(next);
}

/** Suwaki edytora. */
export function setAdjust(patch: Partial<ThemeAdjust>): void {
  editTheme((t, factory) => applyAdjust(t, factory, { ...cleanAdjust(t.adjust, factory), ...patch }));
}

// ---------- Jeden krok „Cofnij” dla dużych zmian (paleta, losowanie, reset) ----------

let undoSnapshot: ThemeFile | null = null;
export const useThemeUndo = create<{ label: string | null }>(() => ({ label: null }));

function bigChange(label: string, fn: (t: ThemeFile, factory: ThemeFile) => ThemeFile): void {
  undoSnapshot = structuredClone(useTheme.getState().current);
  editTheme(fn);
  useThemeUndo.setState({ label });
}

export function undoThemeChange(): void {
  const snap = undoSnapshot;
  if (!snap) return;
  undoSnapshot = null;
  useThemeUndo.setState({ label: null });
  if (isFactory(snap.id)) {
    setActiveTheme(snap.id);
    return;
  }
  const user = [...useTheme.getState().user.filter((u) => u.id !== snap.id), snap];
  useTheme.setState({ user });
  apply(snap);
  scheduleSave(snap);
  void saveActiveId(snap.id);
}

export function applyPaletteToTheme(p: Palette, label: string): void {
  bigChange(label, (t) => applyPalette(t, p));
}

export function randomTheme(label: string): void {
  bigChange(label, (t) => applyPalette(t, randomPalette()));
}

/** Przywraca kolory i suwaki motywu fabrycznego (nazwa i plik zostają). */
export function resetTheme(label: string): void {
  bigChange(label, (t, factory) => applyAdjust({ ...structuredClone(factory), id: t.id, name: t.name, base: factory.id }, factory, defaultAdjust(factory)));
}

export function renameTheme(name: string): void {
  const clean = name.trim().slice(0, 60);
  if (clean) editTheme((t) => ({ ...t, name: clean }));
}

async function loadUserThemes(): Promise<ThemeFile[]> {
  const api = window.beatmaker?.themes;
  if (!api) return [];
  const out: ThemeFile[] = [];
  for (const f of await api.list()) {
    try {
      const t = validateTheme(JSON.parse(f.text), FACTORY_THEMES);
      if (t && !isFactory(t.id)) out.push(t);
    } catch {
      console.warn('Pominięto uszkodzony motyw', f.file);
    }
  }
  const seen = new Set<string>();
  return out.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
}

async function reloadFromDisk(): Promise<void> {
  const user = await loadUserThemes();
  useTheme.setState({ user });
  const cur = useTheme.getState().current;
  if (saveTimer) return; // nasz własny zapis jeszcze trwa
  const fresh = user.find((u) => u.id === cur.id);
  if (fresh && JSON.stringify(fresh) !== JSON.stringify(cur)) apply(fresh);
}

/** Start: motyw z pamięci (bez mignięcia), potem pliki z dysku i obserwowanie folderu. */
export function initThemes(): void {
  apply(cached());
  const api = window.beatmaker;
  if (!api?.themes) return;
  void (async () => {
    const user = await loadUserThemes();
    useTheme.setState({ user });
    let activeId = useTheme.getState().current.id;
    try {
      const raw = await api.settings.read('ustawienia');
      const id = raw ? (JSON.parse(raw) as { theme?: unknown }).theme : undefined;
      if (typeof id === 'string') activeId = id;
    } catch {
      // brak pliku ustawień
    }
    const t = allThemes().find((x) => x.id === activeId) ?? FACTORY_THEMES[0]!;
    if (JSON.stringify(t) !== JSON.stringify(useTheme.getState().current)) apply(t);
    api.themes.onChanged(() => void reloadFromDisk());
  })();
}

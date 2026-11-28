import { KEY_TO_SEMITONE } from './keyboardPiano';

// Skróty klawiszowe jako dane: akcja → lista kombinacji, np. { save: ['Ctrl+S'] }.
// Zapisywane w Dokumenty\Słuchaj Bażancie\Ustawienia\skroty.json.

export const ACTION_IDS = [
  'playStop',
  'modeToggle',
  'undo',
  'redo',
  'newProject',
  'open',
  'save',
  'saveAs',
  'export',
  'palette',
  'settings',
  'workspaceCompose',
  'workspaceArrange',
  'workspaceMix',
  'workspaceVocal',
  'resetLayout',
  'showPlaylist',
  'showSequencer',
  'showPianoRoll',
  'showBrowser',
  'showMixer',
  'showVoice',
  'themeGraphite',
  'themeFlat',
  'themeGlass',
  'lesson',
  'learn',
  'randomLook',
  'glossary',
  'cc0Import',
  'importBeat',
  'trash',
  'ideas',
  'arrangeSong',
  'howTo',
  'coach',
] as const;
export type ActionId = (typeof ACTION_IDS)[number];

export type Bindings = Record<ActionId, string[]>;

export const DEFAULT_BINDINGS: Bindings = {
  playStop: ['Space'],
  modeToggle: ['Ctrl+L'],
  undo: ['Ctrl+Z'],
  redo: ['Ctrl+Y', 'Ctrl+Shift+Z'],
  newProject: ['Ctrl+N'],
  open: ['Ctrl+O'],
  save: ['Ctrl+S'],
  saveAs: ['Ctrl+Shift+S'],
  export: ['Ctrl+E'],
  palette: ['Ctrl+K'],
  settings: ['Ctrl+,'],
  workspaceCompose: ['Ctrl+1'],
  workspaceArrange: ['Ctrl+2'],
  workspaceMix: ['Ctrl+3'],
  workspaceVocal: ['Ctrl+4'],
  resetLayout: [],
  showPlaylist: ['F5'],
  showSequencer: ['F6'],
  showPianoRoll: ['F7'],
  showBrowser: ['F8'],
  showMixer: ['F9'],
  showVoice: ['F10'],
  themeGraphite: [],
  themeFlat: [],
  themeGlass: [],
  lesson: [],
  learn: [],
  randomLook: [],
  glossary: ['F1'],
  cc0Import: [],
  importBeat: [],
  trash: [],
  ideas: ['F2'],
  arrangeSong: [],
  howTo: ['F3'],
  coach: [],
};

const MODIFIER_CODES = new Set(['ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'CapsLock', 'OSLeft', 'OSRight']);

const CODE_NAMES: Record<string, string> = {
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
};

/** Nazwa klawisza z kodu fizycznego (niezależna od układu klawiatury). */
export function keyName(code: string): string | null {
  if (!code || MODIFIER_CODES.has(code)) return null;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return `Num${code.slice(6)}`;
  return CODE_NAMES[code] ?? code;
}

export interface KeyLike {
  code: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

/** „Ctrl+Shift+S” z naciśnięcia; null dla samych modyfikatorów. */
export function comboFromEvent(e: KeyLike): string | null {
  const key = keyName(e.code);
  if (!key) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.shiftKey) parts.push('Shift');
  if (e.altKey) parts.push('Alt');
  parts.push(key);
  return parts.join('+');
}

export function hasModifier(combo: string): boolean {
  return /^(Ctrl|Shift|Alt)\+/.test(combo);
}

/** Czy kombinacja (bez modyfikatorów) to klawisz używany przez klawiaturę-pianino. */
export function isPianoKey(combo: string): boolean {
  if (hasModifier(combo)) return false;
  return Object.keys(KEY_TO_SEMITONE).some((code) => keyName(code) === combo) || combo === '-' || combo === '=';
}

/** Czytelny opis po polsku, np. „Ctrl+Spacja”. */
export function displayCombo(combo: string): string {
  return combo.replace(/(^|\+)Space$/, '$1Spacja').replace(/(^|\+)Delete$/, '$1Delete');
}

const COMBO_RE = /^(Ctrl\+)?(Shift\+)?(Alt\+)?[^+\s]{1,12}$|^(Ctrl\+)?(Shift\+)?(Alt\+)?\+$/;

/** Ustawienia z pliku → komplet skrótów (brakujące akcje dostają domyślne). */
export function mergeBindings(raw: unknown): Bindings {
  const out: Bindings = structuredClone(DEFAULT_BINDINGS);
  const src = (typeof raw === 'object' && raw !== null && 'bindings' in raw ? (raw as { bindings: unknown }).bindings : raw) as Record<string, unknown> | null;
  if (typeof src !== 'object' || src === null) return out;
  for (const id of ACTION_IDS) {
    const v = src[id];
    if (!Array.isArray(v)) continue;
    out[id] = [...new Set(v.filter((c): c is string => typeof c === 'string' && COMBO_RE.test(c)))].slice(0, 4);
  }
  return out;
}

/** Przypisuje kombinację akcji; ta sama kombinacja znika z innych akcji. Zwraca też akcję, której ją zabrano. */
export function assignCombo(b: Bindings, id: ActionId, combo: string, replaceIndex = -1): { bindings: Bindings; takenFrom: ActionId | null } {
  const out: Bindings = structuredClone(b);
  let takenFrom: ActionId | null = null;
  for (const other of ACTION_IDS) {
    if (other === id) continue;
    if (out[other].includes(combo)) {
      out[other] = out[other].filter((c) => c !== combo);
      takenFrom = other;
    }
  }
  const list = out[id].filter((c) => c !== combo);
  if (replaceIndex >= 0 && replaceIndex < out[id].length) {
    const old = out[id][replaceIndex];
    const at = list.indexOf(old!);
    if (at >= 0) list[at] = combo;
    else list.push(combo);
  } else list.push(combo);
  out[id] = list.slice(0, 4);
  return { bindings: out, takenFrom };
}

/** Mapa kombinacja → akcja (do szybkiego dopasowania naciśnięcia). */
export function comboIndex(b: Bindings): Map<string, ActionId> {
  const m = new Map<string, ActionId>();
  for (const id of ACTION_IDS) for (const c of b[id]) if (!m.has(c)) m.set(c, id);
  return m;
}

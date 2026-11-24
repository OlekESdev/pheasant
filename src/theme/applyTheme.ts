import { flattenTheme } from './tokens';
import type { ThemeFile } from './types';

const STYLE_ID = 'bm-theme-tokens';

let lastResolved = new Map<string, string>();

/** Wstrzykuje tokeny motywu jako zmienne CSS. Wywołanie ponowne podmienia motyw bez przeładowania. */
export function applyTheme(theme: ThemeFile, doc: Document = document): void {
  const { cssVars, resolved } = flattenTheme(theme);
  let style = doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = doc.createElement('style');
    style.id = STYLE_ID;
    doc.head.prepend(style);
  }
  const body = [...cssVars].map(([k, v]) => `${k}:${v};`).join('');
  style.textContent = `:root{color-scheme:${theme.colorScheme};${body}}`;
  doc.documentElement.dataset['theme'] = theme.id;
  lastResolved = resolved;
}

/** Wartość tokenu dla widoków canvas, np. token('semantic.accent.base'). */
export function token(key: string): string {
  return lastResolved.get(key) ?? '';
}

import type { Command } from '../project/commands';
import { useProject } from '../project/store';

// Pomocnicy „Zrób to za mnie”: program sam wykonuje krok lekcji i błyska elementem, którego dotyczy.

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Krótki błysk wokół elementu, żeby było widać, gdzie program „kliknął”. */
export function flash(selector: string): void {
  if (typeof document === 'undefined') return;
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) return;
  el.classList.remove('sb-demo-flash');
  void el.offsetWidth;
  el.classList.add('sb-demo-flash');
  setTimeout(() => el.classList.remove('sb-demo-flash'), 1300);
}

/** Klika prawdziwy przycisk w interfejsie (pierwszy pasujący, opcjonalnie po tekście). */
export function clickEl(selector: string, text?: string): boolean {
  if (typeof document === 'undefined') return false;
  const all = [...document.querySelectorAll(selector)].filter((e): e is HTMLElement => e instanceof HTMLElement);
  const el = text ? all.find((e) => (e.textContent ?? '').includes(text)) : all[0];
  if (!el) return false;
  el.classList.add('sb-demo-flash');
  setTimeout(() => el.classList.remove('sb-demo-flash'), 1300);
  el.click();
  return true;
}

export function run(...cmds: Command[]): void {
  const p = useProject.getState();
  for (const c of cmds) p.dispatch(c);
  p.sealHistory();
}

export const doc = () => useProject.getState().doc;

/** Eksport „za mnie”: okno eksportu + od razu eksport całego utworu (zostaje tylko wybrać miejsce zapisu). */
export async function exportForMe(): Promise<void> {
  const { useDialogs } = await import('../ui/file/dialogs');
  useDialogs.getState().show('export');
  const { runExport } = await import('../export/exporter');
  const mode = doc().arrangement.clips.length > 0 ? 'song' : 'pattern';
  await runExport({ mode, kind: 'song', stems: false });
}

import { useProject } from '../project/store';
import { saveCommand, useDialogs } from './file/dialogs';
import { handlePianoKeyDown, handlePianoKeyUp, releaseAllPianoKeys } from './keyboardPiano';

// Skróty klawiszowe. W etapie 6 da się je zmienić w ustawieniach.
export const HOTKEYS = {
  playStop: 'Space',
  octaveDown: 'Minus',
  octaveUp: 'Equal',
  undo: 'Ctrl+Z',
  redo: ['Ctrl+Y', 'Ctrl+Shift+Z'],
  save: 'Ctrl+S',
  open: 'Ctrl+O',
  export: 'Ctrl+E',
} as const;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return type !== 'checkbox' && type !== 'radio' && type !== 'button';
  }
  return false;
}

export function installHotkeys(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    const letter = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
    if (mod && !e.shiftKey && !e.altKey && (letter === 's' || letter === 'o' || letter === 'e')) {
      e.preventDefault();
      if (letter === 's') saveCommand();
      else if (!useDialogs.getState().open) useDialogs.getState().show(letter === 'o' ? 'open' : 'export');
      return;
    }
    if (useDialogs.getState().open) return;
    if (isTyping(e.target)) return;
    const s = useProject.getState();
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.code === 'Space' && !ctrl && !e.altKey) {
      e.preventDefault();
      s.togglePlaying();
    } else if (ctrl && !e.shiftKey && e.code === 'KeyZ') {
      e.preventDefault();
      s.undo();
    } else if (ctrl && (e.code === 'KeyY' || (e.shiftKey && e.code === 'KeyZ'))) {
      e.preventDefault();
      s.redo();
    } else if (handlePianoKeyDown(e)) {
      e.preventDefault();
    }
  };
  // Spacja nie może „klikać” przycisku, który ma fokus.
  const onKeyUp = (e: KeyboardEvent) => {
    if (handlePianoKeyUp(e)) return;
    if (e.code === 'Space' && !isTyping(e.target)) e.preventDefault();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAllPianoKeys);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', releaseAllPianoKeys);
  };
}

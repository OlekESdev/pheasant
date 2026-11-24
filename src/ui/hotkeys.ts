import { useProject } from '../project/store';
import { runAction, useHotkeys } from './actions';
import { useDialogs } from './file/dialogs';
import { handlePianoKeyDown, handlePianoKeyUp, releaseAllPianoKeys } from './keyboardPiano';
import { comboFromEvent, hasModifier } from './keys';

// Obsługa klawiatury: najpierw skróty z pliku skroty.json, potem klawiatura-pianino.

/** Edytor skrótów nagrywa klawisze — wtedy skróty są wyłączone. */
let suspended = false;
export function suspendHotkeys(v: boolean): void {
  suspended = v;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return type !== 'checkbox' && type !== 'radio' && type !== 'button' && type !== 'range' && type !== 'color';
  }
  return false;
}

export function installHotkeys(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (suspended) return;
    const combo = comboFromEvent(e);
    const id = combo ? useHotkeys.getState().index.get(combo) : undefined;
    const modal = useDialogs.getState().open !== null;
    const typing = isTyping(e.target);
    if (id) {
      // W polu tekstowym działają tylko skróty z Ctrl/Alt (bez cofania — tam cofa samo pole).
      const allowed = (!typing || (hasModifier(combo!) && !combo!.startsWith('Shift+') && id !== 'undo' && id !== 'redo')) && (!modal || id === 'palette');
      if (allowed) {
        e.preventDefault();
        if (id === 'palette' && modal) useDialogs.getState().show(null);
        else if (!e.repeat || id === 'undo' || id === 'redo') runAction(id);
        return;
      }
    }
    if (modal || typing) return;
    if (handlePianoKeyDown(e)) e.preventDefault();
  };
  // Spacja nie może „klikać” przycisku, który ma fokus.
  const onKeyUp = (e: KeyboardEvent) => {
    if (handlePianoKeyUp(e)) return;
    if (e.code === 'Space' && !isTyping(e.target)) e.preventDefault();
  };
  const onBlur = () => releaseAllPianoKeys();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    void useProject;
  };
}

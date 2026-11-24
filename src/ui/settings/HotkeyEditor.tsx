import { useEffect, useState } from 'react';
import { pl } from '../../locale/pl';
import { getActions, setBindings, useHotkeys } from '../actions';
import { suspendHotkeys } from '../hotkeys';
import { assignCombo, comboFromEvent, displayCombo, isPianoKey, type ActionId } from '../keys';

type Recording = { id: ActionId; index: number } | null;

export function HotkeyEditor() {
  const bindings = useHotkeys((s) => s.bindings);
  const [rec, setRec] = useState<Recording>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!rec) return;
    suspendHotkeys(true);
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRec(null);
        return;
      }
      const combo = comboFromEvent(e);
      if (!combo) return;
      const { bindings: next, takenFrom } = assignCombo(useHotkeys.getState().bindings, rec.id, combo, rec.index);
      setBindings(next);
      const notes: string[] = [];
      if (takenFrom) notes.push(pl.settings.taken(pl.actions[takenFrom] ?? takenFrom));
      if (isPianoKey(combo)) notes.push(pl.settings.pianoWarn);
      setNote(notes.join(' ') || null);
      setRec(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      suspendHotkeys(false);
    };
  }, [rec]);

  const remove = (id: ActionId, combo: string) => setBindings({ ...bindings, [id]: bindings[id].filter((c) => c !== combo) });

  return (
    <div className="hotkeys">
      <p className="settings__note">{pl.settings.keysNote}</p>
      {note && <p className="settings__note settings__note--warn">{note}</p>}
      <ul className="hotkeys__list">
        {getActions().map((a) => (
          <li key={a.id} className="hotkeys__row">
            <span className="hotkeys__label">{a.label}</span>
            <span className="hotkeys__combos">
              {bindings[a.id].map((c, i) => (
                <span key={c} className="hotkeys__combo">
                  <button type="button" className={`kbd${rec?.id === a.id && rec.index === i ? ' is-rec' : ''}`} onClick={() => setRec({ id: a.id, index: i })}>
                    {rec?.id === a.id && rec.index === i ? pl.settings.press : displayCombo(c)}
                  </button>
                  <button type="button" className="kbd__x" title={pl.settings.remove} aria-label={pl.settings.remove} onClick={() => remove(a.id, c)}>
                    ×
                  </button>
                </span>
              ))}
              {bindings[a.id].length < 4 && (
                <button type="button" className={`kbd kbd--add${rec?.id === a.id && rec.index === -1 ? ' is-rec' : ''}`} title={pl.settings.addHint} onClick={() => setRec({ id: a.id, index: -1 })}>
                  {rec?.id === a.id && rec.index === -1 ? pl.settings.press : bindings[a.id].length === 0 ? pl.settings.none : pl.settings.add}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="settings__note">{pl.settings.fixedKeys}</p>
    </div>
  );
}

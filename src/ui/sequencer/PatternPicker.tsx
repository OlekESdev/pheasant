import { useState } from 'react';
import { pl } from '../../locale/pl';
import { addPattern, duplicatePattern, removePattern, renamePattern } from '../../project/commands';
import { useProject } from '../../project/store';

/** Wybór patternu do edycji + nowy / kopia / nazwa / usuń. */
export function PatternPicker() {
  const patterns = useProject((s) => s.doc.patterns);
  const activeId = useProject((s) => s.doc.activePatternId);
  const setActive = useProject((s) => s.setActivePattern);
  const dispatch = useProject((s) => s.dispatch);
  const [editing, setEditing] = useState<string | null>(null);
  const active = patterns.find((p) => p.id === activeId) ?? patterns[0]!;

  const commit = () => {
    if (editing !== null && editing.trim()) dispatch(renamePattern(active.id, editing));
    setEditing(null);
  };

  return (
    <div className="patterns">
      <span className="seq__toolbar-label">{pl.patterns.label}</span>
      {editing === null ? (
        <select className="patterns__select" aria-label={pl.patterns.pick} title={pl.patterns.pick} value={active.id} onChange={(e) => setActive(e.currentTarget.value)}>
          {patterns.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      ) : (
        <input
          className="patterns__input"
          aria-label={pl.patterns.renamePrompt}
          autoFocus
          maxLength={40}
          value={editing}
          onChange={(e) => setEditing(e.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(null);
          }}
        />
      )}
      <button type="button" className="button button--ghost" title={pl.patterns.addHint} onClick={() => dispatch(addPattern())}>
        {pl.patterns.add}
      </button>
      <button type="button" className="button button--ghost" title={pl.patterns.duplicateHint} onClick={() => dispatch(duplicatePattern(active.id))}>
        {pl.patterns.duplicate}
      </button>
      <button type="button" className="button button--ghost" title={pl.patterns.renameHint} onClick={() => setEditing(active.name)}>
        {pl.patterns.rename}
      </button>
      <button
        type="button"
        className="button button--ghost button--danger"
        title={patterns.length <= 1 ? pl.patterns.removeLast : pl.patterns.removeHint}
        disabled={patterns.length <= 1}
        onClick={() => dispatch(removePattern(active.id))}
      >
        {pl.patterns.remove}
      </button>
    </div>
  );
}

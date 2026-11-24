import { useMemo, useRef, useState } from 'react';
import { pl } from '../../locale/pl';
import { useProject } from '../../project/store';
import { allThemes, setActiveTheme } from '../../theme/themeStore';
import { getActions, useHotkeys } from '../actions';
import { displayCombo } from '../keys';
import { filterEntries, type Entry } from './search';

/** Ctrl+K: wyszukaj i uruchom polecenie, pattern albo motyw. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState(0);
  const bindings = useHotkeys((s) => s.bindings);
  const listRef = useRef<HTMLUListElement>(null);

  const entries = useMemo<Entry[]>(() => {
    const s = useProject.getState();
    const out: Entry[] = getActions().map((a) => {
      const combo = bindings[a.id][0];
      return {
        key: a.id,
        label: a.label,
        ...(combo ? { hint: displayCombo(combo) } : {}),
        search: `${a.keywords} ${pl.actionGroups[a.group] ?? ''}`,
        run: a.run,
      };
    });
    for (const p of s.doc.patterns) {
      out.push({
        key: `pattern:${p.id}`,
        label: pl.palette.pattern(p.name),
        search: 'pattern edytuj',
        run: () => {
          useProject.getState().setActivePattern(p.id);
          useProject.getState().showPanel('sequencer');
        },
      });
    }
    for (const t of allThemes()) {
      if (['graphite', 'flat', 'glass'].includes(t.id)) continue;
      out.push({ key: `theme:${t.id}`, label: pl.palette.theme(t.name), search: 'motyw wyglad', run: () => setActiveTheme(t.id) });
    }
    return out;
  }, [bindings]);

  const results = filterEntries(entries, query);
  const current = Math.min(sel, Math.max(0, results.length - 1));

  const run = (e: Entry | undefined) => {
    if (!e) return;
    onClose();
    // po zamknięciu okna, żeby polecenie otwierające inne okno nie zostało od razu zamknięte
    setTimeout(e.run, 0);
  };

  return (
    <div className="modal modal--top" role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label={pl.topbar.palette}>
        <input
          className="palette__input"
          autoFocus
          placeholder={pl.palette.placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.currentTarget.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const n = Math.max(1, results.length);
              const next = (current + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
              setSel(next);
              listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
              e.preventDefault();
              run(results[current]);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
        />
        <ul className="palette__list" ref={listRef} role="listbox">
          {results.length === 0 && <li className="palette__empty">{pl.palette.empty}</li>}
          {results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === current}>
              <button type="button" className={`palette__item${i === current ? ' is-active' : ''}`} onPointerEnter={() => setSel(i)} onClick={() => run(r)}>
                <span>{r.label}</span>
                {r.hint && <kbd>{r.hint}</kbd>}
              </button>
            </li>
          ))}
        </ul>
        <div className="palette__hint">{pl.palette.hint}</div>
      </div>
    </div>
  );
}

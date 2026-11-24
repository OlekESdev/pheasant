import { useMemo, useState } from 'react';
import { getEngine } from '../../engine/engine';
import { CATEGORIES, searchPresets, type SoundCategory, type SoundPreset } from '../../library/presets';
import { pl } from '../../locale/pl';
import { addChannel } from '../../project/commands';
import { newId } from '../../project/ids';
import { useProject } from '../../project/store';

function keyRootNote(): number {
  // 808 odsłuchujemy w tonacji projektu (oktawa 1).
  const root = useProject.getState().doc.key.root;
  return 24 + root;
}

function previewPreset(p: SoundPreset): void {
  getEngine()?.preview({ kind: p.kind, params: p.params, seed: p.seed, note: keyRootNote(), volume: p.volume ?? -6 });
}

function addPreset(p: SoundPreset): void {
  const id = newId('ch');
  const s = useProject.getState();
  s.dispatch(
    addChannel(
      { name: p.name, kind: p.kind, params: p.params, seed: p.seed, note: keyRootNote(), ...(p.volume !== undefined ? { volume: p.volume } : {}) },
      id,
    ),
  );
  s.selectChannel(id);
}

export function SoundBrowser() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SoundCategory | 'all'>('all');
  const results = useMemo(() => searchPresets(query, category), [query, category]);

  return (
    <div className="browser">
      <input
        className="browser__search"
        type="search"
        placeholder={pl.browser.search}
        aria-label={pl.browser.search}
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      <div className="browser__chips" role="group">
        {(['all', ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            className={`chip${category === c ? ' is-active' : ''}`}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
          >
            {c === 'all' ? pl.browser.all : pl.categories[c]}
          </button>
        ))}
      </div>
      <div className="browser__count">{pl.browser.count(results.length)}</div>
      <ul className="browser__list">
        {results.length === 0 && <li className="browser__none">{pl.browser.none}</li>}
        {results.map((p) => (
          <li key={p.id} className="sound">
            <button
              type="button"
              className="sound__main"
              title={pl.browser.previewHint}
              onClick={() => previewPreset(p)}
              onDoubleClick={() => addPreset(p)}
            >
              <span className="sound__name">{p.name}</span>
              <span className="sound__tags">{p.tags.slice(0, 3).join(' · ')}</span>
            </button>
            <button type="button" className="sound__add" title={pl.browser.add} aria-label={`${pl.browser.add}: ${p.name}`} onClick={() => addPreset(p)}>
              +
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

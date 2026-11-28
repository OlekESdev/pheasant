import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadSample, saveSample } from '../../library/sampleStore';
import { pl } from '../../locale/pl';
import { duplicateProjectFile, filesAvailable, openProjectFile, renameProjectFile, restoreProjectFile, trashProjectFile } from '../../project/files';
import { useProject } from '../../project/store';
import { validateProject } from '../../project/validate';
import { useDialogs } from '../file/dialogs';
import { previewKey, songIntro, stopPreview, usePreview } from '../file/beatPreview';

// Panel „Moje bity”: biblioteka zapisanych projektów w środku programu.

type Sort = 'recent' | 'name' | 'bpm';

const fmtDate = (ms: number) => new Date(ms).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });

/** Wczytuje zapisany bit do odsłuchu (bez otwierania go). */
async function loadForPreview(name: string) {
  const res = await window.beatmaker!.projects.load(name);
  for (const s of res.samples) {
    if (!(await loadSample(s.id))) {
      const bytes = s.bytes.buffer.slice(s.bytes.byteOffset, s.bytes.byteOffset + s.bytes.byteLength) as ArrayBuffer;
      await saveSample({ id: s.id, name: s.name, bytes, added: Date.now() });
    }
  }
  const doc = validateProject(JSON.parse(res.json));
  return doc ? songIntro(doc) : null;
}

export function BeatLibrary() {
  const current = useProject((s) => s.projectName);
  const fileStatusAt = useProject((s) => s.fileStatus?.at ?? 0);
  const preview = usePreview();
  const [list, setList] = useState<SbProjectInfo[] | null>(null);
  const [deleted, setDeleted] = useState<SbDeletedProject[]>([]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [undo, setUndo] = useState<SbDeletedProject | null>(null);
  const [error, setError] = useState<string | null>(null);
  const files = filesAvailable();

  const refresh = useCallback(async () => {
    if (!window.beatmaker?.projects) return;
    const [l, t] = await Promise.all([window.beatmaker.projects.list(), window.beatmaker.projects.listTrash()]);
    setList(l);
    setDeleted(t.slice(0, 10));
  }, []);

  // odśwież po każdym zapisie, otwarciu czy zmianie nazwy (pasek stanu dostaje wtedy nowy komunikat)
  useEffect(() => {
    void refresh();
  }, [refresh, current, fileStatusAt]);
  useEffect(() => () => stopPreview(), []);

  const shown = useMemo(() => {
    const words = query.toLocaleLowerCase('pl').split(/\s+/).filter(Boolean);
    const l = (list ?? []).filter((p) => words.every((w) => p.name.toLocaleLowerCase('pl').includes(w)));
    if (sort === 'name') l.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    if (sort === 'bpm') l.sort((a, b) => (a.bpm ?? 0) - (b.bpm ?? 0));
    return l;
  }, [list, query, sort]);

  if (!files) return <div className="beats beats--empty">{pl.file.browserOnly}</div>;

  const rename = async (from: string, to: string) => {
    setRenaming(null);
    const clean = to.trim();
    if (!clean || clean === from) return;
    if ((list ?? []).some((p) => p.name !== from && p.name.toLocaleLowerCase('pl') === clean.toLocaleLowerCase('pl'))) {
      setError(pl.beats.taken);
      return;
    }
    setError(null);
    await renameProjectFile(from, clean);
    await refresh();
  };

  const remove = async (name: string) => {
    if (preview.id === `beat:${name}`) stopPreview();
    const d = await trashProjectFile(name);
    if (d) setUndo(d);
    await refresh();
  };

  const restore = async (id: string) => {
    await restoreProjectFile(id);
    if (undo?.id === id) setUndo(null);
    await refresh();
  };

  return (
    <div className="beats">
      <div className="beats__bar">
        <input className="beats__search" type="search" placeholder={pl.beats.search} value={query} onChange={(e) => setQuery(e.currentTarget.value)} />
        <select className="voice__select" aria-label={pl.beats.sort} value={sort} onChange={(e) => setSort(e.currentTarget.value as Sort)}>
          <option value="recent">{pl.beats.sortRecent}</option>
          <option value="name">{pl.beats.sortName}</option>
          <option value="bpm">{pl.beats.sortBpm}</option>
        </select>
        <button type="button" className="button button--primary" onClick={() => useDialogs.getState().show('new')}>
          {pl.beats.newBeat}
        </button>
      </div>
      {undo && (
        <div className="beats__undo">
          {pl.beats.removed(undo.name)}
          <button type="button" className="button" onClick={() => void restore(undo.id)}>
            {pl.beats.undo}
          </button>
          <button type="button" className="button button--ghost button--icon" aria-label={pl.ideas.close} onClick={() => setUndo(null)}>
            ×
          </button>
        </div>
      )}
      {error && <div className="beats__error">{error}</div>}
      <div className="beats__meta">
        {list ? pl.beats.count(list.length) : ''}
        <button type="button" className="button button--ghost" onClick={() => void window.beatmaker?.projects.showFolder()}>
          {pl.beats.folder}
        </button>
      </div>
      <ul className="beats__list">
        {list && list.length === 0 && <li className="beats__none">{pl.beats.empty}</li>}
        {list && list.length > 0 && shown.length === 0 && <li className="beats__none">{pl.beats.none}</li>}
        {shown.map((p) => {
          const id = `beat:${p.name}`;
          const playing = preview.id === id;
          const isCurrent = p.name === current;
          return (
            <li key={p.name} className={`beat${isCurrent ? ' is-current' : ''}${playing ? ' is-playing' : ''}`}>
              <button
                type="button"
                className={`button button--icon beat__play${playing ? ' button--on' : ''}`}
                title={playing ? pl.beats.stop : pl.beats.listen}
                aria-label={playing ? pl.beats.stop : pl.beats.listen}
                onClick={() => void previewKey(id, () => loadForPreview(p.name))}
              >
                {playing ? (preview.loading ? '…' : '■') : '▶'}
              </button>
              <div className="beat__info" onDoubleClick={() => !isCurrent && void openProjectFile(p.name)}>
                {renaming === p.name ? (
                  <input
                    className="beat__rename"
                    autoFocus
                    maxLength={80}
                    defaultValue={p.name}
                    aria-label={pl.beats.renamePrompt}
                    title={pl.beats.renamePrompt}
                    onFocus={(e) => e.currentTarget.select()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                      if (e.key === 'Escape') setRenaming(null);
                      e.stopPropagation();
                    }}
                    onBlur={(e) => void rename(p.name, e.currentTarget.value)}
                  />
                ) : (
                  <span className="beat__head">
                    <strong className="beat__name">{p.name}</strong>
                    {isCurrent && <span className="beat__badge">{pl.beats.current}</span>}
                  </span>
                )}
                <span className="beat__details">
                  {[
                    p.bpm ? `${p.bpm} BPM` : null,
                    p.key ? `${pl.noteNames[p.key.root]} ${pl.keyModes[p.key.mode as 'major' | 'minor'] ?? ''}` : null,
                    p.bars ? pl.beats.bars(p.bars) : null,
                    p.vocal ? pl.beats.vocal : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span className="beat__date">{fmtDate(p.modified)}</span>
              </div>
              <div className="beat__actions">
                <button type="button" className="button" disabled={isCurrent} title={isCurrent ? pl.beats.confirmOpenCurrent : undefined} onClick={() => void openProjectFile(p.name)}>
                  {pl.beats.open}
                </button>
                <button type="button" className="button button--ghost button--icon" title={pl.beats.rename} aria-label={pl.beats.rename} onClick={() => setRenaming(p.name)}>
                  ✎
                </button>
                <button
                  type="button"
                  className="button button--ghost button--icon"
                  title={pl.beats.duplicate}
                  aria-label={pl.beats.duplicate}
                  onClick={() => void duplicateProjectFile(p.name).then(() => refresh())}
                >
                  ⧉
                </button>
                <button type="button" className="button button--ghost button--icon" title={pl.beats.remove} aria-label={pl.beats.remove} onClick={() => void remove(p.name)}>
                  🗑
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {deleted.length > 0 && (
        <details className="beats__deleted">
          <summary>
            {pl.beats.deleted} ({deleted.length})
          </summary>
          <ul>
            {deleted.map((d) => (
              <li key={d.id}>
                <span>
                  <strong>{d.name}</strong> <em>{pl.beats.deletedAt(fmtDate(d.deleted))}</em>
                </span>
                <button type="button" className="button" onClick={() => void restore(d.id)}>
                  {pl.beats.restore}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

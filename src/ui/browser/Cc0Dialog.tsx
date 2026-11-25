import { useRef, useState } from 'react';
import { getEngine } from '../../engine/engine';
import { CC0_EXT, importCc0, type Cc0Form } from '../../library/cc0';
import { CATEGORIES } from '../../library/presets';
import { pl } from '../../locale/pl';
import { Modal } from '../file/FileDialogs';

export function Cc0Dialog({ onClose }: { onClose: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [form, setForm] = useState<Cc0Form>({ source: '', author: '', category: 'perc', tags: '', confirmed: false });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; bad?: boolean } | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Cc0Form>(k: K, v: Cc0Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const run = async () => {
    const engine = getEngine();
    setBusy(true);
    setResult(null);
    const decode = async (b: ArrayBuffer) => {
      if (!engine) return;
      const d = await engine.ctx.decodeAudioData(b);
      if (d.duration > 600) throw new Error('za długi');
    };
    const r = await importCc0(files, form, decode);
    setBusy(false);
    const parts = [pl.cc0.done(r.added.length, r.duplicates)];
    if (r.failed.length) parts.push(pl.cc0.failed(r.failed.join(', ')));
    setResult({ text: parts.join(' '), bad: r.failed.length > 0 && r.added.length === 0 });
    if (r.added.length || r.duplicates) setFiles([]);
  };

  return (
    <Modal title={pl.cc0.title} onClose={onClose} busy={busy}>
      <p className="modal__text">{pl.cc0.intro}</p>
      <div className="field">
        <span>{pl.cc0.files}</span>
        <div className="cc0__files">
          <button type="button" className="button" onClick={() => ref.current?.click()}>
            {pl.cc0.pick}
          </button>
          <span className="modal__text modal__text--muted">{files.length ? `${pl.cc0.picked(files.length)}: ${files.map((f) => f.name).join(', ')}` : ''}</span>
        </div>
        <input
          ref={ref}
          type="file"
          multiple
          hidden
          accept={CC0_EXT.map((e) => `.${e}`).join(',')}
          onChange={(e) => {
            setFiles([...(e.currentTarget.files ?? [])].slice(0, 50));
            e.currentTarget.value = '';
          }}
        />
      </div>
      <label className="field field--sm">
        <span>{pl.cc0.source}</span>
        <input value={form.source} placeholder={pl.cc0.sourcePh} maxLength={300} onChange={(e) => set('source', e.currentTarget.value)} />
      </label>
      <div className="cc0__row">
        <label className="field field--sm">
          <span>{pl.cc0.author}</span>
          <input value={form.author} placeholder={pl.cc0.authorPh} maxLength={120} onChange={(e) => set('author', e.currentTarget.value)} />
        </label>
        <label className="field field--sm">
          <span>{pl.cc0.category}</span>
          <select value={form.category} onChange={(e) => set('category', e.currentTarget.value as Cc0Form['category'])}>
            {CATEGORIES.filter((c) => c !== 'loop').map((c) => (
              <option key={c} value={c}>
                {pl.categories[c]}
              </option>
            ))}
            <option value="loop">{pl.categories['loop']}</option>
          </select>
        </label>
      </div>
      <label className="field field--sm">
        <span>{pl.cc0.tags}</span>
        <input value={form.tags} placeholder={pl.cc0.tagsPh} maxLength={200} onChange={(e) => set('tags', e.currentTarget.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={form.confirmed} onChange={(e) => set('confirmed', e.currentTarget.checked)} />
        {pl.cc0.confirm}
      </label>
      {result && <div className={`result${result.bad ? ' is-bad' : ''}`}>{result.text}</div>}
      {window.beatmaker?.library && (
        <p className="modal__text modal__text--muted">
          <button type="button" className="button button--ghost" onClick={() => void window.beatmaker?.library.showFolder()}>
            {pl.cc0.folder}
          </button>{' '}
          {pl.cc0.folderHint}
        </p>
      )}
      <div className="modal__actions">
        <button type="button" className="button" disabled={busy} onClick={onClose}>
          {pl.cc0.close}
        </button>
        <button type="button" className="button button--primary" disabled={busy || !files.length || !form.confirmed} onClick={() => void run()}>
          {busy ? pl.cc0.working : pl.cc0.start}
        </button>
      </div>
    </Modal>
  );
}

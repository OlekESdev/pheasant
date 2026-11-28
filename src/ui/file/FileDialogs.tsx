import { HowToDialog, IdeasDialog } from '../ideas/IdeasDialog';
import { useEffect, useState, type ReactNode } from 'react';
import { runExport, useExport } from '../../export/exporter';
import type { ExportKind } from '../../export/plan';
import type { PlayMode } from '../../engine/sequence';
import { pl } from '../../locale/pl';
import { isAutoNamed, nameCurrentProject, openProjectFile, saveProjectAs } from '../../project/files';
import { useProject } from '../../project/store';
import { Cc0Dialog } from '../browser/Cc0Dialog';
import { CommandPalette } from '../palette/CommandPalette';
import { GlossaryDialog } from '../tutorial/GlossaryPanel';
import { useDialogs } from './dialogs';
import { LearningCenter } from '../tutorial/LearningCenter';
import { NewProjectDialog, NoticeDialog, TrashDialog } from './ProjectDialogs';
import { t } from '../../locale/lang';

export function Modal({ title, children, onClose, busy = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, busy]);
  return (
    <div className="modal" role="presentation" onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal__box" role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="modal__title">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function OpenDialog({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<SbProjectInfo[] | null>(null);
  const current = useProject((s) => s.projectName);
  useEffect(() => {
    void window.beatmaker?.projects.list().then(setList, () => setList([]));
  }, []);
  const open = async (name: string) => {
    onClose();
    await openProjectFile(name);
  };
  return (
    <Modal title={pl.file.openTitle} onClose={onClose}>
      {list === null ? null : list.length === 0 ? (
        <p className="modal__text">{pl.file.noProjects}</p>
      ) : (
        <ul className="projects">
          {list.map((p) => (
            <li key={p.name}>
              <button type="button" className={`projects__item${p.name === current ? ' is-current' : ''}`} onClick={() => void open(p.name)}>
                <span className="projects__name">{p.name}</span>
                <span className="projects__date">{pl.file.modified(new Date(p.modified).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' }))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose}>
          {pl.file.cancel}
        </button>
      </div>
    </Modal>
  );
}

function SaveAsDialog({ onClose }: { onClose: () => void }) {
  const current = useProject((s) => s.projectName);
  const auto = isAutoNamed(current);
  const docName = useProject((s) => s.doc.name);
  const [name, setName] = useState(current && !auto ? current : current ?? docName ?? t('Mój bit', 'My beat'));
  const [exists, setExists] = useState(false);
  const clean = name.trim();
  useEffect(() => {
    let alive = true;
    void window.beatmaker?.projects.exists(clean).then((v) => alive && setExists(v && clean.toLocaleLowerCase('pl') !== (current ?? '').toLocaleLowerCase('pl')));
    return () => {
      alive = false;
    };
  }, [clean, current]);
  const save = async () => {
    if (!clean || exists) return;
    onClose();
    await nameCurrentProject(clean);
  };
  const saveCopy = async () => {
    if (!clean) return;
    onClose();
    await saveProjectAs(clean);
  };
  return (
    <Modal title={pl.file.saveAsTitle} onClose={onClose}>
      <p className="modal__text modal__text--muted">{pl.file.saveAsText}</p>
      <label className="field">
        <span>{pl.file.nameLabel}</span>
        <input
          autoFocus
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
      </label>
      {exists && <p className="modal__text modal__text--muted">{pl.file.exists}</p>}
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose}>
          {pl.file.cancel}
        </button>
        {current && (
          <button type="button" className="button" title={pl.file.saveAsCopyHint} disabled={!clean} onClick={() => void saveCopy()}>
            {pl.file.saveAsCopy}
          </button>
        )}
        <button type="button" className="button button--primary" disabled={!clean || exists} onClick={() => void save()}>
          {pl.file.confirmSave}
        </button>
      </div>
    </Modal>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      {options.map((o) => (
        <label key={o.id} className={`choice__item${value === o.id ? ' is-active' : ''}`} title={o.hint}>
          <input type="radio" checked={value === o.id} onChange={() => onChange(o.id)} />
          <span>
            {o.label}
            {o.hint && <small>{o.hint}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function ExportDialog({ onClose }: { onClose: () => void }) {
  const hasClips = useProject((s) => s.doc.arrangement.clips.length > 0);
  const playMode = useProject((s) => s.playMode);
  const [mode, setMode] = useState<PlayMode>(hasClips && playMode === 'song' ? 'song' : hasClips ? 'song' : 'pattern');
  const [kind, setKind] = useState<ExportKind>('song');
  const [files, setFiles] = useState<'mix' | 'stems'>('mix');
  const { busy, progress, label, result } = useExport();

  useEffect(() => {
    useExport.setState({ result: null, progress: 0 });
  }, []);

  const start = () => {
    useProject.getState().setPlaying(false);
    void runExport({ mode, kind, stems: files === 'stems' });
  };

  return (
    <Modal title={pl.export.title} onClose={onClose} busy={busy}>
      <Choice
        label={pl.export.what}
        value={mode}
        onChange={setMode}
        options={[
          { id: 'song', label: pl.export.whatSong },
          { id: 'pattern', label: pl.export.whatPattern },
        ]}
      />
      <Choice
        label={pl.export.how}
        value={kind}
        onChange={setKind}
        options={[
          { id: 'song', label: pl.export.howTail, hint: pl.export.howTailHint },
          { id: 'loop', label: pl.export.howLoop, hint: pl.export.howLoopHint },
        ]}
      />
      <Choice
        label={pl.export.files}
        value={files}
        onChange={setFiles}
        options={[
          { id: 'mix', label: pl.export.filesMix },
          { id: 'stems', label: pl.export.filesStems, hint: pl.export.filesStemsHint },
        ]}
      />
      <p className="modal__text modal__text--muted">{pl.export.format}</p>
      {busy && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span className="progress__label">{label}</span>
          <span className="progress__bar">
            <span style={{ transform: `scaleX(${progress})` }} />
          </span>
        </div>
      )}
      {result && (
        <div className={`result${result.ok ? '' : ' is-bad'}`}>
          <strong>{result.text}</strong>
          {result.detail && <span>{result.detail}</span>}
          {result.file && (
            <button type="button" className="button button--ghost" onClick={() => void window.beatmaker?.exports.showItem(result.file!)}>
              {pl.export.show}
            </button>
          )}
        </div>
      )}
      <div className="modal__actions">
        <button type="button" className="button" disabled={busy} onClick={onClose}>
          {pl.export.close}
        </button>
        <button type="button" className="button button--primary" disabled={busy} onClick={start}>
          {busy ? pl.export.working : pl.export.start}
        </button>
      </div>
    </Modal>
  );
}

export function FileDialogs() {
  const open = useDialogs((s) => s.open);
  const show = useDialogs((s) => s.show);
  const close = () => show(null);
  if (open === 'open') return <OpenDialog onClose={close} />;
  if (open === 'saveAs') return <SaveAsDialog onClose={close} />;
  if (open === 'export') return <ExportDialog onClose={close} />;
  if (open === 'palette') return <CommandPalette onClose={close} />;
  if (open === 'glossary') return <GlossaryDialog onClose={close} />;
  if (open === 'cc0') return <Cc0Dialog onClose={close} />;
  if (open === 'new') return <NewProjectDialog onClose={close} />;
  if (open === 'trash') return <TrashDialog onClose={close} />;
  if (open === 'notice') return <NoticeDialog onClose={close} />;
  if (open === 'ideas') return <IdeasDialog onClose={close} />;
  if (open === 'howto') return <HowToDialog onClose={close} />;
  if (open === 'learn') return <LearningCenter onClose={close} />;
  return null;
}

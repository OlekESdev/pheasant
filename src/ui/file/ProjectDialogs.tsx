import { useEffect, useState } from 'react';
import { useExport } from '../../export/exporter';
import { projectFromTemplate, randomTemplate, TEMPLATE_GENRES, TEMPLATES } from '../../library/templates';
import { pl } from '../../locale/pl';
import { emptyTrashItem, restoreFromTrash } from '../../project/commands';
import { newProject } from '../../project/files';
import { useProject } from '../../project/store';
import type { ProjectDoc } from '../../project/types';
import { flash, setIdeasProg, useIdeas } from '../ideas/ideasState';
import { previewTemplate, stopPreview, usePreview } from './beatPreview';
import { useDialogs } from './dialogs';
import { Modal } from './FileDialogs';

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const [genre, setGenre] = useState<string | null>(null);
  const preview = usePreview();
  useEffect(() => () => stopPreview(), []);
  const pick = (doc: ProjectDoc | undefined, prog: string | null, name?: string) => {
    stopPreview();
    onClose();
    useExport.setState({ result: null });
    setIdeasProg(prog);
    useIdeas.setState({ skipped: [] });
    void newProject(doc).then(() => {
      if (name) flash(pl.newProject.opened(name));
    });
  };
  const list = TEMPLATES.filter((t) => !genre || t.genre === genre);
  return (
    <Modal title={pl.newProject.title} onClose={onClose}>
      <p className="modal__text modal__text--muted">{pl.newProject.intro}</p>
      <div className="templates__genres" role="tablist">
        {[null, ...TEMPLATE_GENRES].map((g) => (
          <button key={g ?? 'all'} type="button" role="tab" aria-selected={genre === g} className={`chip${genre === g ? ' is-active' : ''}`} onClick={() => setGenre(g)}>
            {g ?? pl.newProject.all}
          </button>
        ))}
      </div>
      <div className="templates">
        {!genre && (
          <>
            <button
              type="button"
              className="template template--special"
              onClick={() => {
                const t = randomTemplate(1 + Math.floor(Math.random() * 1e6));
                pick(projectFromTemplate(t), t.prog, t.name);
              }}
            >
              <strong>{pl.newProject.random}</strong>
              <span>{pl.newProject.randomHint}</span>
            </button>
            <button type="button" className="template template--special" onClick={() => pick(undefined, null)}>
              <strong>{pl.newProject.empty}</strong>
              <span>{pl.newProject.emptyHint}</span>
            </button>
          </>
        )}
        {list.map((t) => {
          const on = preview.id === t.id;
          return (
            <div key={t.id} className={`template${on ? ' is-playing' : ''}`}>
              <div className="template__head">
                <strong>{t.name}</strong>
                <span className="template__meta">
                  {t.bpm} BPM · {pl.noteNames[t.key.root]} {pl.keyModes[t.key.mode]}
                </span>
              </div>
              <span>{t.description}</span>
              <div className="template__actions">
                <button type="button" className={`button button--icon${on ? ' button--on' : ''}`} title={on ? pl.newProject.stop : pl.newProject.listen} aria-label={on ? pl.newProject.stop : pl.newProject.listen} onClick={() => void previewTemplate(t)}>
                  {on ? (preview.loading ? '…' : '■') : '▶'}
                </button>
                <button type="button" className="button button--primary" onClick={() => pick(projectFromTemplate(t), t.prog, t.name)}>
                  {pl.newProject.pick}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose}>
          {pl.newProject.cancel}
        </button>
      </div>
    </Modal>
  );
}

export function TrashDialog({ onClose }: { onClose: () => void }) {
  const trash = useProject((s) => s.doc.trash ?? []);
  const dispatch = useProject((s) => s.dispatch);
  const fmt = (t: number) => new Date(t).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' });
  return (
    <Modal title={pl.trash.title} onClose={onClose}>
      <p className="modal__text modal__text--muted">{pl.trash.intro}</p>
      {trash.length === 0 ? (
        <p className="modal__text">{pl.trash.empty}</p>
      ) : (
        <ul className="trash">
          {[...trash].reverse().map((t) => (
            <li key={t.id} className="trash__row">
              <span className="trash__name">
                {t.kind === 'channel' ? pl.trash.channel(t.channel.name) : pl.trash.pattern(t.pattern.name)}
                <small>{fmt(t.deletedAt)}</small>
              </span>
              <button type="button" className="button button--primary" onClick={() => dispatch(restoreFromTrash(t.id))}>
                {pl.trash.restore}
              </button>
              <button type="button" className="button button--ghost button--danger" title={pl.trash.removeHint} onClick={() => dispatch(emptyTrashItem(t.id))}>
                {pl.trash.remove}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose}>
          {pl.trash.close}
        </button>
      </div>
    </Modal>
  );
}

export function NoticeDialog({ onClose }: { onClose: () => void }) {
  const notice = useDialogs((s) => s.notice);
  if (!notice) return null;
  return (
    <Modal title={notice.title} onClose={onClose}>
      <p className="modal__text">{notice.text}</p>
      <div className="modal__actions">
        <button type="button" className="button button--primary" autoFocus onClick={onClose}>
          OK
        </button>
      </div>
    </Modal>
  );
}

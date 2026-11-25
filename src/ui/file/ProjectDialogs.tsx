import { TEMPLATES, projectFromTemplate } from '../../library/templates';
import { pl } from '../../locale/pl';
import { emptyTrashItem, restoreFromTrash } from '../../project/commands';
import { newProject } from '../../project/files';
import { useProject } from '../../project/store';
import { useDialogs } from './dialogs';
import { Modal } from './FileDialogs';

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const pick = (fn: () => Promise<void>) => {
    onClose();
    void fn();
  };
  return (
    <Modal title={pl.newProject.title} onClose={onClose}>
      <p className="modal__text">{pl.newProject.intro}</p>
      <div className="templates">
        <button type="button" className="template" onClick={() => pick(() => newProject())}>
          <strong>{pl.newProject.empty}</strong>
          <span>{pl.newProject.emptyHint}</span>
        </button>
        {TEMPLATES.map((t) => (
          <button key={t.id} type="button" className="template" onClick={() => pick(() => newProject(projectFromTemplate(t)))}>
            <strong>{t.name}</strong>
            <span>{t.description}</span>
          </button>
        ))}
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

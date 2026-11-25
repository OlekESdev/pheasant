import { useEffect, useRef, useState } from 'react';
import { pl } from '../../locale/pl';
import { filesAvailable } from '../../project/files';
import { useProject } from '../../project/store';
import { saveCommand, useDialogs } from './dialogs';
import { importBeatCommand } from './importBeatAction';

/** Menu „Plik” w górnym pasku + nazwa projektu i stan zapisu. */
export function FileMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const show = useDialogs((s) => s.show);
  const projectName = useProject((s) => s.projectName);
  const dirty = useProject((s) => s.doc !== s.savedDoc);
  const trashCount = useProject((s) => s.doc.trash?.length ?? 0);
  const files = filesAvailable();

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  const item = (label: string, onClick: () => void, opts: { shortcut?: string; disabled?: boolean } = {}) => (
    <button
      type="button"
      role="menuitem"
      className="menu__item"
      disabled={opts.disabled}
      onClick={() => {
        setOpen(false);
        onClick();
      }}
    >
      <span>{label}</span>
      {opts.shortcut && <kbd>{opts.shortcut}</kbd>}
    </button>
  );

  return (
    <div className="filemenu" ref={ref}>
      <button type="button" className={`button${open ? ' button--on' : ''}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {pl.file.menu}
      </button>
      {open && (
        <div className="menu" role="menu">
          {item(pl.file.new, () => show('new'), { shortcut: 'Ctrl+N' })}
          {item(pl.file.open, () => show('open'), { shortcut: 'Ctrl+O', disabled: !files })}
          {item(pl.file.save, saveCommand, { shortcut: 'Ctrl+S', disabled: !files })}
          {item(pl.file.saveAs, () => show('saveAs'), { disabled: !files })}
          <div className="menu__sep" />
          {item(pl.file.export, () => show('export'), { shortcut: 'Ctrl+E' })}
          {item(pl.file.importBeat, () => void importBeatCommand())}
          {item(pl.file.trash(trashCount), () => show('trash'))}
          <div className="menu__sep" />
          {item(pl.file.showFolder, () => void window.beatmaker?.projects.showFolder(), { disabled: !files })}
        </div>
      )}
      <span className="filemenu__name" title={files ? pl.file.autosave : pl.file.browserOnly}>
        {projectName ?? pl.file.untitled}
        {files && (dirty || projectName) && (
          <span className={`filemenu__state${dirty ? ' is-dirty' : ''}`}>{dirty ? `• ${pl.file.unsaved}` : `✓ ${pl.file.saved}`}</span>
        )}
      </span>
    </div>
  );
}

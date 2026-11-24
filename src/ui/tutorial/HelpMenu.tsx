import { useEffect, useRef, useState } from 'react';
import { pl } from '../../locale/pl';
import { startTutorial, useTutorial } from '../../tutorial/tutorial';
import { useDialogs } from '../file/dialogs';

export function HelpMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const step = useTutorial((s) => s.step);
  const finished = useTutorial((s) => s.finished);
  const active = useTutorial((s) => s.active);
  const show = useDialogs((s) => s.show);
  const toggleDrawer = useDialogs((s) => s.toggleDrawer);
  const canResume = !finished && step > 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  const item = (label: string, run: () => void, disabled = false) => (
    <button
      type="button"
      role="menuitem"
      className="menu__item"
      disabled={disabled}
      onClick={() => {
        setOpen(false);
        run();
      }}
    >
      <span>{label}</span>
    </button>
  );

  return (
    <div className="filemenu helpmenu" ref={ref}>
      <button type="button" className={`button button--ghost${open ? ' button--on' : ''}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {pl.help.menu}
      </button>
      {open && (
        <div className="menu menu--right" role="menu">
          {item(canResume ? pl.help.resume : pl.help.lesson, () => void startTutorial(), active)}
          {item(pl.help.restart, () => void startTutorial(true))}
          <div className="menu__sep" />
          {item(pl.help.glossary, () => show('glossary'))}
          {item(pl.help.keys, () => toggleDrawer(true, 'keys'))}
        </div>
      )}
    </div>
  );
}

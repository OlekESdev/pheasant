import { useEffect, useRef, useState } from 'react';
import { pl } from '../../locale/pl';
import { startTutorial, useTutorial } from '../../tutorial/tutorial';
import { useDialogs } from '../file/dialogs';
import { openIdeas, toggleCoach, useIdeas } from '../ideas/ideasState';
import { resetHints, toggleHints, useHints } from '../hints/PanelHint';
import { LANG } from '../../locale/lang';
import { switchLanguage } from '../settings/LanguagePicker';

export function HelpMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fb = useTutorial((s) => s.lessons['first-beat']);
  const active = useTutorial((s) => s.active);
  const show = useDialogs((s) => s.show);
  const toggleDrawer = useDialogs((s) => s.toggleDrawer);
  const coachOn = useIdeas((s) => s.coachOn);
  const hintsOn = useHints((s) => s.on);
  const canResume = !!fb && !fb.finished && fb.step > 0;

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
          {item(pl.help.center, () => show('learn'))}
          {item(canResume ? pl.help.resume : pl.help.lesson, () => void startTutorial(false, 'first-beat'), active)}
          <div className="menu__sep" />
          {item(pl.help.howTo, () => show('howto'))}
          {item(pl.help.ideas, () => openIdeas())}
          {item(coachOn ? pl.coach.hide : pl.coach.show, () => toggleCoach())}
          {item(hintsOn ? pl.hints.menuOn : pl.hints.menuOff, () => toggleHints())}
          {item(pl.hints.reset, () => resetHints())}
          <div className="menu__sep" />
          {item(pl.help.glossary, () => show('glossary'))}
          {item(pl.help.keys, () => toggleDrawer(true, 'keys'))}
          {item(LANG === 'en' ? '🇵🇱 Polski' : '🇬🇧 English', () => void switchLanguage(LANG === 'en' ? 'pl' : 'en'))}
        </div>
      )}
    </div>
  );
}

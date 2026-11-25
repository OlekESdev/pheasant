import { driver, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useEffect, useRef } from 'react';
import { pl } from '../../locale/pl';
import { markSeen, nextStep, previousStep, startTutorial, stopTutorial, useTutorial } from '../../tutorial/tutorial';

function button(label: string, cls: string, onClick: () => void, title?: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = `button ${cls}`;
  if (title) b.title = title;
  b.addEventListener('click', onClick);
  return b;
}

/** Podświetlenie elementu i okienko z poleceniem (driver.js). Strona pozostaje klikalna. */
export function TutorialOverlay() {
  const active = useTutorial((s) => s.active);
  const step = useTutorial((s) => s.step);
  const justDone = useTutorial((s) => s.justDone);
  const lesson = useTutorial((s) => s.lesson);
  const drv = useRef<Driver | null>(null);

  useEffect(() => {
    if (!active) {
      drv.current?.destroy();
      drv.current = null;
      return;
    }
    if (!drv.current) {
      drv.current = driver({
        allowClose: false,
        allowKeyboardControl: false,
        allowPageInteraction: true,
        overlayOpacity: 0.5,
        overlayColor: '#000',
        stagePadding: 6,
        stageRadius: 10,
        smoothScroll: false,
        focus: 'none',
        popoverClass: 'sb-tour',
        showButtons: [],
      });
    }
    const d = drv.current;
    const s = lesson.steps[step];
    if (!s) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const show = () => {
      const el = s.target ? document.querySelector(s.target) : null;
      const visible = el instanceof HTMLElement && el.offsetWidth > 0;
      if (s.target && !visible && tries++ < 12) {
        timer = setTimeout(show, 150);
        return;
      }
      d.highlight({
        ...(visible ? { element: el } : {}),
        popover: {
          title: useTutorial.getState().justDone ? pl.help.good : s.title,
          description: s.text,
          side: 'bottom',
          align: 'start',
          onPopoverRender: (pop) => {
            pop.footer.style.display = 'flex';
            pop.footerButtons.replaceChildren();
            pop.progress.style.display = 'block';
            pop.progress.textContent = pl.help.step(step + 1, lesson.steps.length);
            const btns = pop.footerButtons;
            if (step > 0 && step < lesson.steps.length - 1) btns.append(button(pl.help.back, 'button--ghost', previousStep));
            if (step < lesson.steps.length - 1) btns.append(button(pl.help.pause, 'button--ghost', () => void stopTutorial(), pl.help.pauseHint));
            if (s.button) btns.append(button(s.button, 'button--primary', nextStep));
            else btns.append(button(pl.help.skip, 'button--ghost', nextStep));
          },
        },
      });
    };
    timer = setTimeout(show, 60);
    const refresh = setInterval(() => drv.current?.refresh(), 400);
    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(refresh);
    };
  }, [active, step, lesson]);

  // „Dobrze!” — tylko podmiana tytułu, bez ponownego rysowania okienka (nie miga).
  useEffect(() => {
    const t = document.querySelector('.driver-popover.sb-tour .driver-popover-title');
    const s = lesson.steps[step];
    if (t && s) t.textContent = justDone ? pl.help.good : s.title;
    document.querySelector('.driver-popover.sb-tour')?.classList.toggle('is-done', justDone);
  }, [justDone, step, lesson]);

  useEffect(() => () => drv.current?.destroy(), []);
  return null;
}

/** Propozycja lekcji przy pierwszym uruchomieniu. */
export function LessonOffer() {
  const seen = useTutorial((s) => s.seen);
  const active = useTutorial((s) => s.active);
  if (seen || active) return null;
  return (
    <div className="offer" role="dialog" aria-label={pl.help.offerTitle}>
      <strong>{pl.help.offerTitle}</strong>
      <p>{pl.help.offerText}</p>
      <div className="offer__actions">
        <button type="button" className="button button--ghost" title={pl.help.offerLaterHint} onClick={markSeen}>
          {pl.help.offerLater}
        </button>
        <button type="button" className="button button--primary" onClick={() => void startTutorial(true)}>
          {pl.help.offerStart}
        </button>
      </div>
    </div>
  );
}

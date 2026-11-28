import { driver, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useEffect, useRef } from 'react';
import { pl } from '../../locale/pl';
import { markSeen, nextStep, previousStep, runDemo, startTutorial, stopTutorial, toggleCollapsed, useTutorial } from '../../tutorial/tutorial';
import { useDialogs } from '../file/dialogs';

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
  const collapsed = useTutorial((s) => s.collapsed);
  const drv = useRef<Driver | null>(null);

  // Zwinięte okienko albo krok „swobodny”: bez przyciemnienia, cały program pod ręką.
  useEffect(() => {
    const s = lesson.steps[step];
    document.body.classList.toggle('sb-tour-min', active && collapsed);
    document.body.classList.toggle('sb-tour-free', active && !collapsed && !!s?.free);
    return () => document.body.classList.remove('sb-tour-min', 'sb-tour-free');
  }, [active, collapsed, step, lesson]);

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
            pop.progress.textContent = `${lesson.icon} ${lesson.title} · ${pl.help.step(step + 1, lesson.steps.length)}`;
            const min = button('–', 'button--ghost button--icon sb-tour__min', () => toggleCollapsed(), pl.help.collapseHint);
            min.setAttribute('aria-label', pl.help.collapseHint);
            pop.wrapper.prepend(min);
            const bar = document.createElement('div');
            bar.className = 'sb-tour__bar';
            const fill = document.createElement('i');
            fill.style.width = `${((step + 1) / lesson.steps.length) * 100}%`;
            bar.append(fill);
            pop.progress.after(bar);
            if (s.demo) {
              const demo = button(pl.help.demo, 'sb-tour__demo', () => void runDemo(), pl.help.demoHint);
              pop.description.after(demo);
            }
            if (s.free) {
              const tip = document.createElement('p');
              tip.className = 'sb-tour__free';
              tip.textContent = pl.help.freeTip;
              pop.description.after(tip);
            }
            const btns = pop.footerButtons;
            if (step > 0 && step < lesson.steps.length - 1) btns.append(button(pl.help.back, 'button--ghost', previousStep));
            if (step < lesson.steps.length - 1) btns.append(button(pl.help.pause, 'button--ghost', () => void stopTutorial(), pl.help.pauseHint));
            if (step === lesson.steps.length - 1)
              btns.append(
                button(pl.help.moreLessons, 'button--ghost', () => {
                  void stopTutorial(true).then(() => useDialogs.getState().show('learn'));
                }),
              );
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

/** Zwinięta lekcja: mały pasek w rogu, cały program dostępny. */
export function TutorialPill() {
  const active = useTutorial((s) => s.active);
  const collapsed = useTutorial((s) => s.collapsed);
  const lesson = useTutorial((s) => s.lesson);
  const step = useTutorial((s) => s.step);
  const justDone = useTutorial((s) => s.justDone);
  if (!active || !collapsed) return null;
  const s = lesson.steps[step];
  return (
    <div className={`tour-pill${justDone ? ' is-done' : ''}`} role="status">
      <span className="tour-pill__icon" aria-hidden="true">
        {lesson.icon}
      </span>
      <span className="tour-pill__text">
        <b>{justDone ? pl.help.good : s?.title}</b>
        <small>{pl.help.step(step + 1, lesson.steps.length)}</small>
      </span>
      {s?.demo && (
        <button type="button" className="button button--ghost" title={pl.help.demoHint} onClick={() => void runDemo()}>
          {pl.help.demoShort}
        </button>
      )}
      <button type="button" className="button button--primary" onClick={() => toggleCollapsed(false)}>
        {pl.help.expand}
      </button>
    </div>
  );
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
        <button
          type="button"
          className="button"
          onClick={() => {
            markSeen();
            useDialogs.getState().show('learn');
          }}
        >
          {pl.help.offerCenter}
        </button>
        <button type="button" className="button button--primary" onClick={() => void startTutorial(true, 'first-beat')}>
          {pl.help.offerStart}
        </button>
      </div>
    </div>
  );
}

import { pl } from '../../locale/pl';
import { LESSONS } from '../../tutorial/lessons';
import { startTutorial, useTutorial } from '../../tutorial/tutorial';
import { Modal } from '../file/FileDialogs';

/** Centrum nauki: wszystkie lekcje z postępem — zacznij, wznów albo powtórz. */
export function LearningCenter({ onClose }: { onClose: () => void }) {
  const progress = useTutorial((s) => s.lessons);
  const done = LESSONS.filter((l) => progress[l.id]?.finished).length;
  const start = (id: string, restart: boolean) => {
    onClose();
    void startTutorial(restart, id);
  };
  return (
    <Modal title={pl.help.learnTitle} onClose={onClose}>
      <p className="modal__text">{pl.help.learnIntro}</p>
      <div className="learn__summary">
        <span>{pl.help.learnAllDone(done, LESSONS.length)}</span>
        <span className="learn__bar" aria-hidden="true">
          <i style={{ width: `${(done / LESSONS.length) * 100}%` }} />
        </span>
      </div>
      <ul className="learn">
        {LESSONS.map((l, i) => {
          const pr = progress[l.id];
          const resumable = !!pr && !pr.finished && pr.step > 0;
          return (
            <li key={l.id} className={`learn__card${pr?.finished ? ' is-done' : ''}`}>
              <span className="learn__icon" aria-hidden="true">
                {l.icon}
              </span>
              <div className="learn__body">
                <strong>{l.title}</strong>
                <p>{l.description}</p>
                <small>
                  {pl.help.learnMinutes(l.minutes)} · {pl.help.learnSteps(l.steps.length)}
                  {i === 0 && !pr?.finished && <span className="learn__badge">{pl.help.learnRecommended}</span>}
                  {pr?.finished && <span className="learn__badge learn__badge--ok">{pl.help.learnDone}</span>}
                  {resumable && <span className="learn__badge">{pl.help.learnProgress(pr.step + 1, l.steps.length)}</span>}
                </small>
              </div>
              <div className="learn__actions">
                {resumable ? (
                  <>
                    <button type="button" className="button button--primary" onClick={() => start(l.id, false)}>
                      {pl.help.learnResume}
                    </button>
                    <button type="button" className="button button--ghost" onClick={() => start(l.id, true)}>
                      {pl.help.learnAgain}
                    </button>
                  </>
                ) : (
                  <button type="button" className={`button${pr?.finished ? '' : ' button--primary'}`} data-lesson={l.id} onClick={() => start(l.id, true)}>
                    {pr?.finished ? pl.help.learnAgain : pl.help.learnStart}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose}>
          {pl.help.learnClose}
        </button>
      </div>
    </Modal>
  );
}

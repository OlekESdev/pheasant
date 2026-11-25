import { useExport } from '../../export/exporter';
import { nextTip, type TipId } from '../../library/assist';
import { pl } from '../../locale/pl';
import { useProject } from '../../project/store';
import { useTutorial } from '../../tutorial/tutorial';
import { openIdeas, runTip, skipTip, toggleCoach, useIdeas, type IdeasTab } from '../ideas/ideasState';

const MORE: Partial<Record<TipId, IdeasTab>> = { groove: 'groove', bass: 'bass', chords: 'chords', melody: 'melody' };

/** Pasek „Co dalej?”: jedna podpowiedź naraz, z przyciskiem, który robi to za użytkownika. */
export function Coach() {
  const doc = useProject((s) => s.doc);
  const exported = useExport((s) => !!s.result?.ok);
  const { coachOn, skipped, flash } = useIdeas();
  const lesson = useTutorial((s) => s.active);
  // pusty element trzyma miejsce w siatce okna (wiersz o wysokości 0)
  if (!coachOn || lesson) return <div className="coach-slot" />;
  const tip = nextTip(doc, exported, new Set(skipped));
  const t = pl.coach.tips[tip]!;
  const more = MORE[tip];
  return (
    <aside className="coach" aria-label={pl.coach.label}>
      <span className="coach__badge">💡 {pl.coach.label}</span>
      <span className="coach__text">{flash ?? t.text}</span>
      <span className="coach__actions">
        <button type="button" className="button button--primary" onClick={() => runTip(tip)}>
          {t.action}
          {tip !== 'vocal' && tip !== 'export' && tip !== 'done' ? ` — ${pl.coach.doIt.toLowerCase()}` : ''}
        </button>
        {more && (
          <button type="button" className="button" onClick={() => openIdeas(more)}>
            {pl.coach.choose}
          </button>
        )}
        {tip !== 'done' && (
          <button type="button" className="button button--ghost" onClick={() => skipTip(tip)}>
            {pl.coach.skip}
          </button>
        )}
        <button type="button" className="button button--ghost button--icon" title={`${pl.coach.hide} — ${pl.coach.hideHint}`} aria-label={pl.coach.hide} onClick={() => toggleCoach(false)}>
          ×
        </button>
      </span>
    </aside>
  );
}

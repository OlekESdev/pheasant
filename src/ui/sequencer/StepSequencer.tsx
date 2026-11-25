import { useEffect, useRef } from 'react';
import { pl } from '../../locale/pl';
import { openIdeas } from '../ideas/ideasState';
import { clearChannelSteps, copyFirstBarToAll, setPatternLength, setStep } from '../../project/commands';
import { selectActivePattern, usePlayhead, useProject } from '../../project/store';
import { DEFAULT_VELOCITY, PATTERN_LENGTHS, STEPS_PER_BAR } from '../../project/types';
import { ChannelEditor } from './ChannelEditor';
import { ChannelRow } from './ChannelRow';
import { PatternPicker } from './PatternPicker';

/** Podświetlenie aktualnie granego kroku przez jedną regułę CSS (bez przerysowywania siatki). */
function PlayheadStyle() {
  const step = usePlayhead((s) => s.step);
  if (step < 0) return null;
  return <style>{`.seq .step[data-i="${step}"]{box-shadow:inset 0 0 0 2px var(--c-step-playhead)}.seq .ruler__cell[data-i="${step}"]{color:var(--c-step-playhead)}`}</style>;
}

export function StepSequencer() {
  const channels = useProject((s) => s.doc.channels);
  const pattern = useProject(selectActivePattern);
  const selected = useProject((s) => s.selectedChannelId);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);

  // Malowanie kroków przeciąganiem: jedna kreska = jeden krok cofania.
  const paint = useRef<{ value: number; key: string } | null>(null);
  useEffect(() => {
    const up = () => {
      if (paint.current) seal();
      paint.current = null;
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('blur', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('blur', up);
    };
  }, [seal]);

  const onStepDown = (channelId: string, i: number, on: boolean) => {
    const value = on ? 0 : DEFAULT_VELOCITY;
    paint.current = { value, key: `paint:${Date.now()}` };
    dispatch(setStep(channelId, i, value, paint.current.key));
  };
  const onStepEnter = (channelId: string, i: number) => {
    if (paint.current) dispatch(setStep(channelId, i, paint.current.value, paint.current.key));
  };

  const bars = pattern.length / STEPS_PER_BAR;

  return (
    <div className="seq">
      <PlayheadStyle />
      <div className="seq__toolbar">
        <PatternPicker />
        <span className="piano__sep" />
        <span className="seq__toolbar-label">{pl.sequencer.length}</span>
        <div className="segment" role="group" aria-label={pl.sequencer.length}>
          {PATTERN_LENGTHS.map((len) => (
            <button
              key={len}
              type="button"
              className={`segment__item${len === pattern.length ? ' is-active' : ''}`}
              aria-pressed={len === pattern.length}
              onClick={() => dispatch(setPatternLength(len))}
            >
              {pl.sequencer.bars(len / STEPS_PER_BAR)}
            </button>
          ))}
        </div>
        <span className="seq__toolbar-spacer" />
        <button type="button" className="button button--primary" title={pl.ideas.buttonHint} onClick={() => openIdeas('groove')}>
          {pl.ideas.button}
        </button>
        <button
          type="button"
          className="button button--ghost"
          title={pl.sequencer.copyBarHint}
          disabled={!selected || pattern.length === 16}
          onClick={() => selected && dispatch(copyFirstBarToAll(selected))}
        >
          {pl.sequencer.copyBar}
        </button>
        <button
          type="button"
          className="button button--ghost"
          title={pl.sequencer.clearHint}
          disabled={!selected}
          onClick={() => selected && dispatch(clearChannelSteps(selected))}
        >
          {pl.sequencer.clear}
        </button>
      </div>

      <div className="seq__scroll">
        {channels.length === 0 ? (
          <p className="seq__empty">{pl.sequencer.empty}</p>
        ) : (
          <div className="seq__grid" style={{ ['--seq-steps' as string]: pattern.length }}>
            <div className="seq__row seq__row--ruler" aria-hidden="true">
              <div className="seq__head" />
              <div className="seq__steps">
                {Array.from({ length: pattern.length }, (_, i) => (
                  <span key={i} className={`ruler__cell${i % 4 === 0 ? ' is-beat' : ''}${i % 16 === 0 ? ' is-bar' : ''}`} data-i={i}>
                    {i % 16 === 0 ? i / 16 + 1 : i % 4 === 0 ? '·' : ''}
                  </span>
                ))}
              </div>
            </div>
            {channels.map((ch) => (
              <ChannelRow
                key={ch.id}
                channel={ch}
                steps={pattern.steps[ch.id] ?? []}
                noteCount={pattern.notes[ch.id]?.length ?? 0}
                length={pattern.length}
                selected={ch.id === selected}
                onStepDown={onStepDown}
                onStepEnter={onStepEnter}
              />
            ))}
          </div>
        )}
        {channels.length > 0 && <p className="seq__hint">{pl.sequencer.addHint}</p>}
        <span className="sr-only">{pl.sequencer.bars(bars)}</span>
      </div>

      <ChannelEditor />
    </div>
  );
}

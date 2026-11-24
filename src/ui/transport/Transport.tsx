import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { pl } from '../../locale/pl';
import { setBpm, setSwing } from '../../project/commands';
import { useMeter, usePlayhead, useProject } from '../../project/store';
import { MAX_BPM, MIN_BPM } from '../../project/types';
import { Knob } from '../controls/Knob';

function Position() {
  const step = usePlayhead((s) => s.step);
  const songStep = usePlayhead((s) => s.songStep);
  const mode = useProject((st) => st.playMode);
  const s = Math.max(0, mode === 'song' ? songStep : step);
  const text = `${Math.floor(s / 16) + 1}.${Math.floor((s % 16) / 4) + 1}.${(s % 4) + 1}`;
  return (
    <span className="transport__pos" title={pl.transport.position}>
      {text}
    </span>
  );
}

function BpmField() {
  const bpm = useProject((s) => s.doc.bpm);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const [draft, setDraft] = useState<string | null>(null);
  const drag = useRef<{ y: number; bpm: number } | null>(null);

  const commit = () => {
    if (draft !== null) {
      const v = Number(draft.replace(',', '.'));
      if (Number.isFinite(v)) dispatch(setBpm(v));
      seal();
    }
    setDraft(null);
  };
  const onPointerDown = (e: PointerEvent<HTMLSpanElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, bpm };
  };
  const onPointerMove = (e: PointerEvent<HTMLSpanElement>) => {
    if (!drag.current) return;
    const delta = (drag.current.y - e.clientY) / (e.shiftKey ? 20 : 3);
    dispatch(setBpm(Math.round(drag.current.bpm + delta)));
  };
  const onPointerUp = () => {
    if (drag.current) seal();
    drag.current = null;
  };

  return (
    <div className="bpm" title={pl.transport.bpmHint}>
      <input
        className="bpm__input"
        aria-label={pl.transport.bpm}
        inputMode="decimal"
        value={draft ?? String(bpm).replace('.', ',')}
        onFocus={(e) => {
          setDraft(String(bpm));
          e.currentTarget.select();
        }}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const next = Math.min(MAX_BPM, Math.max(MIN_BPM, bpm + (e.key === 'ArrowUp' ? 1 : -1)));
            dispatch(setBpm(next));
            setDraft(String(next));
          }
        }}
      />
      <span className="bpm__label" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
        {pl.transport.bpm}
      </span>
    </div>
  );
}

const DB_FLOOR = -48;
const toWidth = (peak: number) => {
  if (peak <= 0) return 0;
  const db = 20 * Math.log10(peak);
  return Math.max(0, Math.min(1, (db - DB_FLOOR) / -DB_FLOOR));
};

function Meter() {
  const { peakL, peakR, clipAt } = useMeter();
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!clipAt) return;
    const t = setTimeout(() => setNow(performance.now()), 1200);
    setNow(performance.now());
    return () => clearTimeout(t);
  }, [clipAt]);
  const clipping = clipAt > 0 && now - clipAt < 1000;
  return (
    <div className={`meter${clipping ? ' is-clip' : ''}`} title={clipping ? pl.transport.clip : pl.transport.meter} aria-label={pl.transport.meter}>
      <span className="meter__bar" style={{ transform: `scaleX(${toWidth(peakL)})` }} />
      <span className="meter__bar" style={{ transform: `scaleX(${toWidth(peakR)})` }} />
    </div>
  );
}

function ModeToggle() {
  const mode = useProject((s) => s.playMode);
  const setMode = useProject((s) => s.setPlayMode);
  const opts = [
    { id: 'pattern' as const, label: pl.transport.modePattern, hint: pl.transport.modePatternHint },
    { id: 'song' as const, label: pl.transport.modeSong, hint: pl.transport.modeSongHint },
  ];
  return (
    <div className="segment" role="group" aria-label={pl.transport.mode}>
      {opts.map((o) => (
        <button key={o.id} type="button" className={`segment__item${mode === o.id ? ' is-active' : ''}`} aria-pressed={mode === o.id} title={o.hint} onClick={() => setMode(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Transport() {
  const playing = useProject((s) => s.playing);
  const toggle = useProject((s) => s.togglePlaying);
  const swing = useProject((s) => s.doc.swing);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const canUndo = useProject((s) => s.history.past.length > 0);
  const canRedo = useProject((s) => s.history.future.length > 0);
  const undo = useProject((s) => s.undo);
  const redo = useProject((s) => s.redo);

  return (
    <div className="transport">
      <button type="button" className="button button--icon" disabled={!canUndo} title={pl.topbar.undo} aria-label={pl.topbar.undo} onClick={undo}>
        ↶
      </button>
      <button type="button" className="button button--icon" disabled={!canRedo} title={pl.topbar.redo} aria-label={pl.topbar.redo} onClick={redo}>
        ↷
      </button>
      <button
        type="button"
        className={`transport__play${playing ? ' is-playing' : ''}`}
        title={playing ? pl.transport.stop : pl.transport.play}
        aria-label={playing ? pl.transport.stop : pl.transport.play}
        aria-pressed={playing}
        onClick={toggle}
      >
        {playing ? '■' : '▶'}
      </button>
      <ModeToggle />
      <Position />
      <BpmField />
      <div className="transport__swing">
        <Knob
          size="sm"
          showLabel={false}
          label={pl.transport.swing}
          title={`${pl.transport.swing}: ${swing}% — ${pl.transport.swingHint}`}
          value={swing / 100}
          defaultValue={0}
          min={0}
          max={1}
          unit="%"
          onChange={(v) => dispatch(setSwing(v * 100))}
          onCommit={seal}
        />
        <span className="transport__swing-label">{pl.transport.swing}</span>
      </div>
      <Meter />
    </div>
  );
}

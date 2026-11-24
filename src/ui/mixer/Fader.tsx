import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { formatValue } from '../controls/knobMath';
import { dbToFader, faderToDb } from './faderMath';

interface Props {
  label: string;
  db: number;
  defaultDb: number;
  height: number;
  onChange: (db: number) => void;
  onCommit: () => void;
}

/** Pionowy suwak głośności: przeciągnij (Shift = precyzyjnie), kółko myszy, podwójne kliknięcie = domyślna. */
export function Fader({ label, db, defaultDb, height, onChange, onCommit }: Props) {
  const drag = useRef<{ y: number; pos: number } | null>(null);
  const pos = dbToFader(db);
  const travel = height - 14;

  const setPos = (p: number) => onChange(Math.round(faderToDb(Math.min(1, Math.max(0, p))) * 10) / 10);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    const clickPos = 1 - (e.clientY - r.top - 7) / travel;
    const onThumb = Math.abs(clickPos - pos) * travel < 10;
    const start = onThumb ? pos : clickPos;
    if (!onThumb) setPos(clickPos);
    drag.current = { y: e.clientY, pos: start };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const k = e.shiftKey ? 0.2 : 1;
    const p = drag.current.pos + ((drag.current.y - e.clientY) / travel) * k;
    drag.current = { y: e.clientY, pos: Math.min(1, Math.max(0, p)) };
    setPos(drag.current.pos);
  };
  const end = () => {
    if (drag.current) onCommit();
    drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 1;
    if (e.key === 'ArrowUp') onChange(Math.min(6, db + step));
    else if (e.key === 'ArrowDown') onChange(Math.max(-60, db - step));
    else return;
    e.preventDefault();
    onCommit();
  };

  return (
    <div
      className="fader"
      style={{ height }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={-60}
      aria-valuemax={6}
      aria-valuenow={Math.round(db)}
      aria-valuetext={formatValue(db, 'dB')}
      title={`${label}: ${formatValue(db, 'dB')}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onWheel={(e) => {
        onChange(Math.max(-60, Math.min(6, db + (e.deltaY < 0 ? 0.5 : -0.5))));
        onCommit();
      }}
      onDoubleClick={() => {
        onChange(defaultDb);
        onCommit();
      }}
      onKeyDown={onKeyDown}
    >
      <span className="fader__track" />
      <span className="fader__zero" style={{ bottom: 7 + dbToFader(0) * travel }} />
      <span className="fader__thumb" style={{ bottom: pos * travel }} />
    </div>
  );
}

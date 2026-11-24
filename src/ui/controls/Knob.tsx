import { useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { formatValue, fromNorm, toNorm, type KnobRange } from './knobMath';

export interface KnobProps extends KnobRange {
  label: string;
  value: number;
  defaultValue: number;
  unit: string;
  onChange: (value: number) => void;
  /** Wywoływane po puszczeniu pokrętła (koniec jednego kroku cofania). */
  onCommit?: () => void;
  size?: 'sm' | 'md';
  /** Środek łuku (np. dla panoramy) zamiast początku. */
  bipolar?: boolean;
  title?: string;
  showLabel?: boolean;
  /** Pokaż wartość pod etykietą (domyślnie tak). */
  showValue?: boolean;
}

const START = -135;
const SWEEP = 270;

function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p = (a: number) => {
    const rad = ((a - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)] as const;
  };
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M ${x0} ${y0} A ${r} ${r} 0 ${large} ${sweep} ${x1} ${y1}`;
}

/**
 * Pokrętło: przeciągnij w górę/dół (Shift = precyzyjnie), kółko myszy, strzałki,
 * podwójne kliknięcie przywraca wartość domyślną.
 */
export function Knob(props: KnobProps) {
  const { label, value, defaultValue, unit, onChange, onCommit, size = 'md', bipolar = false, showLabel = true, showValue = true } = props;
  const range: KnobRange = { min: props.min, max: props.max, ...(props.curve ? { curve: props.curve } : {}) };
  const drag = useRef<{ y: number; norm: number } | null>(null);
  const [active, setActive] = useState(false);
  const norm = toNorm(value, range);

  const setNorm = (n: number) => onChange(fromNorm(n, range));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, norm };
    setActive(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const sens = e.shiftKey ? 800 : 160;
    const n = drag.current.norm + (drag.current.y - e.clientY) / sens;
    drag.current = { y: e.clientY, norm: Math.min(1, Math.max(0, n)) };
    setNorm(drag.current.norm);
  };
  const end = () => {
    if (drag.current) onCommit?.();
    drag.current = null;
    setActive(false);
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    setNorm(norm + (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 0.005 : 0.03));
    onCommit?.();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.shiftKey ? 0.005 : 0.03;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') setNorm(norm + d);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') setNorm(norm - d);
    else if (e.key === 'Home') setNorm(0);
    else if (e.key === 'End') setNorm(1);
    else return;
    e.preventDefault();
    onCommit?.();
  };

  const px = size === 'sm' ? 22 : 34;
  const c = px / 2;
  const r = c - 3;
  const angle = START + SWEEP * norm;
  const from = bipolar ? 0 : START;
  const text = formatValue(value, unit);

  return (
    <div className={`knob knob--${size}${active ? ' is-active' : ''}`} title={props.title ? `${props.title} — ${text}` : `${label}: ${text}`}>
      <div
        className="knob__dial"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(norm * 100)}
        aria-valuetext={text}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
        onDoubleClick={() => {
          onChange(defaultValue);
          onCommit?.();
        }}
      >
        <svg width={px} height={px} viewBox={`0 0 ${px} ${px}`} aria-hidden="true">
          <path className="knob__track" d={arc(c, c, r, START, START + SWEEP)} />
          {Math.abs(angle - from) > 0.5 && <path className="knob__value" d={arc(c, c, r, Math.min(from, angle), Math.max(from, angle))} />}
          <line
            className="knob__pointer"
            x1={c}
            y1={c}
            x2={c + (r - 2) * Math.cos(((angle - 90) * Math.PI) / 180)}
            y2={c + (r - 2) * Math.sin(((angle - 90) * Math.PI) / 180)}
          />
        </svg>
      </div>
      {showLabel && (
        <>
          <span className="knob__label">{label}</span>
          {showValue && <span className="knob__value-text">{text}</span>}
        </>
      )}
    </div>
  );
}

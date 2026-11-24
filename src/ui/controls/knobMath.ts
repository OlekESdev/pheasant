export interface KnobRange {
  min: number;
  max: number;
  curve?: 'lin' | 'log';
}

/** Wartość → pozycja pokrętła 0…1. */
export function toNorm(v: number, r: KnobRange): number {
  const x = Math.min(r.max, Math.max(r.min, v));
  if (r.curve === 'log' && r.min > 0) return Math.log(x / r.min) / Math.log(r.max / r.min);
  if (r.max === r.min) return 0;
  return (x - r.min) / (r.max - r.min);
}

/** Pozycja 0…1 → wartość. */
export function fromNorm(n: number, r: KnobRange): number {
  const t = Math.min(1, Math.max(0, n));
  if (r.curve === 'log' && r.min > 0) return r.min * (r.max / r.min) ** t;
  return r.min + t * (r.max - r.min);
}

/** Czytelny zapis wartości z jednostką. */
export function formatValue(v: number, unit: string): string {
  const pl = (s: string) => s.replace('.', ',');
  switch (unit) {
    case 'Hz':
      return v >= 1000 ? `${pl((v / 1000).toFixed(1))} kHz` : `${Math.round(v)} Hz`;
    case 's':
      return v < 1 ? `${Math.round(v * 1000)} ms` : `${pl(v.toFixed(2))} s`;
    case 'ms':
      return `${Math.round(v)} ms`;
    case '%':
      return `${Math.round(v * 100)}%`;
    case 'dB':
      return v <= -59.5 ? '−∞ dB' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${pl(Math.abs(v).toFixed(1))} dB`;
    case 'pan':
      return Math.abs(v) < 0.02 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `P${Math.round(v * 100)}`;
    case 'st':
      return `${v > 0 ? '+' : ''}${Math.round(v)} st`;
    default:
      return pl(v.toFixed(2));
  }
}

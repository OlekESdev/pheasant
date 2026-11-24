import { describe, expect, it } from 'vitest';
import { formatValue, fromNorm, toNorm } from './knobMath';

describe('pokrętło', () => {
  it('skala liniowa w obie strony', () => {
    const r = { min: -1, max: 1 };
    expect(toNorm(0, r)).toBe(0.5);
    expect(fromNorm(0.25, r)).toBe(-0.5);
    expect(toNorm(5, r)).toBe(1);
  });
  it('skala logarytmiczna: środek pokrętła to średnia geometryczna', () => {
    const r = { min: 100, max: 10_000, curve: 'log' as const };
    expect(fromNorm(0.5, r)).toBeCloseTo(1000, 6);
    expect(toNorm(fromNorm(0.37, r), r)).toBeCloseTo(0.37, 9);
  });
  it('formatuje wartości po polsku', () => {
    expect(formatValue(1500, 'Hz')).toBe('1,5 kHz');
    expect(formatValue(0.25, 's')).toBe('250 ms');
    expect(formatValue(1.5, 's')).toBe('1,50 s');
    expect(formatValue(0.5, '%')).toBe('50%');
    expect(formatValue(-6, 'dB')).toBe('−6,0 dB');
    expect(formatValue(-60, 'dB')).toBe('−∞ dB');
    expect(formatValue(0, 'pan')).toBe('C');
    expect(formatValue(-0.5, 'pan')).toBe('L50');
  });
});

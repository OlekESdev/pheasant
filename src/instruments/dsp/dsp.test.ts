import { describe, expect, it } from 'vitest';
import { Biquad, filterBuffer } from './biquad';
import { mulberry32 } from './random';
import { applyFades, dbToGain, gainToDb, midiToFreq, normalize, peak, softClip } from './util';

const SR = 44_100;

function sine(freq: number, seconds = 0.5): Float32Array {
  const b = new Float32Array(Math.round(SR * seconds));
  for (let i = 0; i < b.length; i++) b[i] = Math.sin((2 * Math.PI * freq * i) / SR);
  return b;
}

/** Poziom RMS z pominięciem stanu przejściowego filtra. */
function rms(b: Float32Array, skip = 2000): number {
  let s = 0;
  for (let i = skip; i < b.length; i++) s += (b[i] ?? 0) ** 2;
  return Math.sqrt(s / (b.length - skip));
}

describe('generator losowy', () => {
  it('ten sam seed daje ten sam ciąg', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('wartości w zakresie [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 10_000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('narzędzia DSP', () => {
  it('przelicza decybele i nuty', () => {
    expect(dbToGain(0)).toBe(1);
    expect(gainToDb(dbToGain(-6))).toBeCloseTo(-6, 6);
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(57)).toBeCloseTo(220, 6);
  });
  it('softClip nie przekracza ±1', () => {
    for (const x of [-10, -1, 0, 0.5, 1, 10]) expect(Math.abs(softClip(x, 5))).toBeLessThanOrEqual(1 + 1e-9);
  });
  it('normalize ustawia szczyt', () => {
    const b = normalize(sine(100).map((v) => v * 0.1), 0.5);
    expect(peak(b)).toBeCloseTo(0.5, 4);
  });
  it('wyciszenia zerują brzegi', () => {
    const b = applyFades(new Float32Array(1000).fill(1), SR, 1, 1);
    expect(b[0]).toBe(0);
    expect(Math.abs(b[999] ?? 1)).toBeLessThan(0.05);
  });
});

describe('filtr biquad', () => {
  it('lowpass przepuszcza niskie i tłumi wysokie', () => {
    const low = rms(filterBuffer(sine(100), new Biquad(SR, 'lowpass', 1000)));
    const high = rms(filterBuffer(sine(10_000), new Biquad(SR, 'lowpass', 1000)));
    expect(low).toBeGreaterThan(0.65);
    expect(high).toBeLessThan(0.02);
  });
  it('highpass tłumi niskie', () => {
    const low = rms(filterBuffer(sine(50), new Biquad(SR, 'highpass', 2000)));
    expect(low).toBeLessThan(0.01);
  });
  it('peaking +6 dB wzmacnia częstotliwość środkową', () => {
    const r = rms(filterBuffer(sine(1000), new Biquad(SR, 'peaking', 1000, 1, 6)));
    expect(gainToDb(r / Math.SQRT1_2)).toBeCloseTo(6, 0);
  });
});

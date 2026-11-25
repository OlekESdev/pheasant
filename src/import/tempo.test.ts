import { describe, expect, it } from 'vitest';
import { barSlices, detectTempo } from './tempo';

/** Prosty bit: kick na raz i trzy, hi-hat na ósemkach, trochę szumu. */
function beat(bpm: number, seconds: number, offset = 0, sr = 44100): Float32Array {
  const out = new Float32Array(Math.round(seconds * sr));
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < out.length; i++) out[i] = rnd() * 0.01;
  const beatS = 60 / bpm;
  for (let b = 0; offset + b * beatS < seconds; b++) {
    const start = Math.round((offset + b * beatS) * sr);
    const kick = b % 2 === 0;
    for (let i = 0; i < sr * 0.15 && start + i < out.length; i++) {
      const env = Math.exp(-i / (sr * (kick ? 0.05 : 0.01)));
      out[start + i]! += kick ? Math.sin((i / sr) * 2 * Math.PI * 55) * env * (b % 4 === 0 ? 0.9 : 0.6) : rnd() * env * 0.3;
    }
    // ósemka pomiędzy
    const half = Math.round((offset + (b + 0.5) * beatS) * sr);
    for (let i = 0; i < sr * 0.03 && half + i < out.length; i++) out[half + i]! += rnd() * Math.exp(-i / (sr * 0.008)) * 0.2;
  }
  return out;
}

describe('wykrywanie tempa', () => {
  for (const bpm of [80, 92, 140, 128]) {
    it(`rozpoznaje ${bpm} BPM`, () => {
      const r = detectTempo(beat(bpm, 20, 0.3), 44100)!;
      expect(Math.abs(r.bpm - bpm)).toBeLessThan(1.5);
      expect(Math.abs(r.offset - 0.3) % ((60 / bpm) * 4)).toBeLessThan(0.05);
    });
  }
  it('cisza → brak wyniku', () => {
    expect(detectTempo(new Float32Array(44100 * 5), 44100)).toBeNull();
  });
  it('tnie na takty, przy długich utworach co 2 takty', () => {
    expect(barSlices(8, 120, 0)).toEqual([0, 0.25, 0.5, 0.75]);
    expect(barSlices(8, 120, 0.5)[0]).toBe(0);
    const long = barSlices(300, 90, 0);
    expect(long.length).toBeLessThanOrEqual(64);
    expect(long[1]! * 300).toBeCloseTo((60 / 90) * 4 * 2, 3);
  });
});

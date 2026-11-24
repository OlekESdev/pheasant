import { describe, expect, it } from 'vitest';
import { mulberry32 } from './dsp/random';
import { peak } from './dsp/util';
import { BUFFER_KINDS, GENERATOR_KINDS, getGenerator } from './registry';
import { defaultParams } from './types';

const SR = 44_100;

/** Szacuje częstotliwość podstawową z przejść przez zero w podanym fragmencie. */
function zeroCrossFreq(b: Float32Array, from: number, to: number): number {
  let n = 0;
  for (let i = from + 1; i < to; i++) if ((b[i - 1] ?? 0) < 0 && (b[i] ?? 0) >= 0) n++;
  return n / ((to - from) / SR);
}

describe('generatory dźwięku', () => {
  it('każdy rodzaj ma generator', () => expect(GENERATOR_KINDS.length).toBe(9));

  for (const kind of BUFFER_KINDS) {
    describe(kind, () => {
      const g = getGenerator(kind);
      const params = defaultParams(g.params);
      const buf = g.render(params, { sampleRate: SR, seed: 1, midi: 36 });

      it('daje poprawny, niepusty dźwięk bez przesteru', () => {
        expect(buf.length).toBeGreaterThan(SR * 0.02);
        expect(buf.length).toBeLessThan(SR * 5);
        expect(buf.every((v) => Number.isFinite(v))).toBe(true);
        expect(peak(buf)).toBeGreaterThan(0.5);
        expect(peak(buf)).toBeLessThanOrEqual(1);
      });

      it('ten sam seed daje identyczny dźwięk, inny seed inny', () => {
        const again = g.render(params, { sampleRate: SR, seed: 1, midi: 36 });
        expect(again).toEqual(buf);
        const other = g.render(params, { sampleRate: SR, seed: 2, midi: 36 });
        expect(other).not.toEqual(buf);
      });

      it('zaczyna i kończy się ciszą (bez trzasków)', () => {
        expect(Math.abs(buf[0] ?? 1)).toBeLessThan(0.01);
        expect(Math.abs(buf[buf.length - 1] ?? 1)).toBeLessThan(0.01);
      });

      it('skrajne wartości pokręteł też działają', () => {
        for (const pick of ['min', 'max'] as const) {
          const p = Object.fromEntries(g.params.map((s) => [s.id, s[pick]]));
          const b = g.render(p, { sampleRate: SR, seed: 9, midi: 24 });
          expect(b.every((v) => Number.isFinite(v))).toBe(true);
          expect(peak(b)).toBeLessThanOrEqual(1);
        }
      });

      it('„Wariant” zostaje w zakresie pokręteł', () => {
        const rng = mulberry32(5);
        for (let i = 0; i < 20; i++) {
          const v = g.randomize(rng, params);
          for (const s of g.params) {
            expect(v[s.id]).toBeGreaterThanOrEqual(s.min);
            expect(v[s.id]).toBeLessThanOrEqual(s.max);
          }
        }
      });
    });
  }

  it('kick wybrzmiewa w częstotliwości ustawionej pokrętłem tune', () => {
    const g = getGenerator('kick');
    const b = g.render({ ...defaultParams(g.params), tune: 50, decay: 1.2, drive: 0, click: 0 }, { sampleRate: SR, seed: 3, midi: 36 });
    const f = zeroCrossFreq(b, Math.round(SR * 0.3), Math.round(SR * 0.8));
    expect(f).toBeGreaterThan(45);
    expect(f).toBeLessThan(56);
  });

  it('808 gra nutę, o którą prosimy', () => {
    const g = getGenerator('bass808');
    const p = { ...defaultParams(g.params), drive: 0, decay: 2, tone: 6000 };
    for (const midi of [29, 36, 41]) {
      const b = g.render(p, { sampleRate: SR, seed: 1, midi });
      const f = zeroCrossFreq(b, Math.round(SR * 0.4), Math.round(SR * 1.2));
      const expected = 440 * 2 ** ((midi - 69) / 12);
      expect(Math.abs(f - expected) / expected).toBeLessThan(0.04);
    }
  });
});

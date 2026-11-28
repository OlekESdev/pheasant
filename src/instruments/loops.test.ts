import { describe, expect, it } from 'vitest';
import { peak } from './dsp/util';
import { foldTail, loopDuration, renderLoop, type LoopStyleId } from './loops';
import { detectOnsets, gridSlices } from './slicer';

const SR = 44_100;
const STYLES: LoopStyleId[] = ['soul', 'choir', 'strings', 'lofi', 'guitar'];

describe('generator pętli', () => {
  for (const style of STYLES) {
    it(`${style}: ma dokładną długość taktów, jest głośny i bez błędów`, () => {
      const spec = { style, seed: 4, root: 5, mode: 'minor' as const, bpm: 90, bars: 2 };
      const buf = renderLoop(spec, SR);
      expect(buf.length).toBe(Math.ceil(loopDuration(spec) * SR));
      expect(buf.every((v) => Number.isFinite(v))).toBe(true);
      expect(peak(buf)).toBeGreaterThan(0.8);
      expect(peak(buf)).toBeLessThanOrEqual(1);
    });
  }

  it('ten sam seed daje tę samą pętlę, inny seed inną', () => {
    const a = renderLoop({ style: 'guitar', seed: 1, root: 0, mode: 'major', bpm: 100, bars: 1 }, SR);
    const b = renderLoop({ style: 'guitar', seed: 1, root: 0, mode: 'major', bpm: 100, bars: 1 }, SR);
    const c = renderLoop({ style: 'guitar', seed: 2, root: 0, mode: 'major', bpm: 100, bars: 1 }, SR);
    expect(a).toEqual(b);
    expect(c).not.toEqual(a);
  });
});

describe('pętla bez przerwy', () => {
  it('ogon za końcem trafia na początek', () => {
    const buf = new Float32Array([1, 1, 1, 1, 0.5, 0.25]);
    expect(Array.from(foldTail(buf, 4))).toEqual([1.5, 1.25, 1, 1]);
  });
  it('koniec pętli przechodzi w początek bez skoku i bez wyciszenia', () => {
    const buf = renderLoop({ style: 'strings', seed: 3, root: 0, mode: 'minor', bpm: 90, bars: 2 }, SR);
    const end = Math.abs(buf[buf.length - 1]!);
    const rms = Math.sqrt(buf.slice(-2000).reduce((s, v) => s + v * v, 0) / 2000);
    expect(rms).toBeGreaterThan(0.01); // na końcu nadal gra (nie ma wyciszenia do zera)
    expect(Math.abs(buf[0]! - buf[buf.length - 1]!)).toBeLessThan(Math.max(0.2, end + 0.2));
  });
});

describe('cięcie próbek', () => {
  it('siatka', () => {
    expect(gridSlices(4)).toEqual([0, 0.25, 0.5, 0.75]);
    expect(gridSlices(0)).toEqual([0]);
  });

  it('znajduje uderzenia w sygnale testowym', () => {
    const len = SR * 2;
    const buf = new Float32Array(len);
    const hits = [0.3, 0.75, 1.2, 1.6];
    for (const h of hits) {
      const s = Math.round(h * SR);
      for (let i = 0; i < SR * 0.2 && s + i < len; i++) buf[s + i] = Math.sin((2 * Math.PI * 300 * i) / SR) * Math.exp(-i / (SR * 0.05));
    }
    const found = detectOnsets(buf, SR).slice(1).map((x) => x * 2);
    expect(found).toHaveLength(hits.length);
    found.forEach((f, i) => expect(Math.abs(f - hits[i]!)).toBeLessThan(0.02));
  });

  it('cisza i bardzo krótki sygnał dają jeden kawałek', () => {
    expect(detectOnsets(new Float32Array(SR), SR)).toEqual([0]);
    expect(detectOnsets(new Float32Array(100), SR)).toEqual([0]);
  });

  it('pętla soul daje kilka sensownych cięć i respektuje limit', () => {
    const buf = renderLoop({ style: 'soul', seed: 2, root: 5, mode: 'minor', bpm: 88, bars: 2 }, SR);
    const cuts = detectOnsets(buf, SR, { maxSlices: 8 });
    expect(cuts.length).toBeGreaterThanOrEqual(3);
    expect(cuts.length).toBeLessThanOrEqual(8);
    expect(cuts[0]).toBe(0);
    for (let i = 1; i < cuts.length; i++) expect(cuts[i]!).toBeGreaterThan(cuts[i - 1]!);
  });
});

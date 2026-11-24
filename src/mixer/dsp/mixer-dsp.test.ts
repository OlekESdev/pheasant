import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../instruments/dsp/random';
import { Compressor, compFromAmount } from './compressor';
import { delaySeconds, PingPongDelay } from './delay';
import { LufsMeter } from './lufs';
import { CEILING, MasterDsp, softClip } from './master';
import { Reverb } from './reverb';
import { DEFAULT_STRIP, panGains, StripDsp } from './strip';

const SR = 44_100;
const BLOCK = 128;

function sine(freq: number, amp: number, seconds: number): Float32Array {
  const b = new Float32Array(Math.round(SR * seconds));
  for (let i = 0; i < b.length; i++) b[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR);
  return b;
}

/** Przepuszcza sygnał przez procesor blokami po 128 próbek (jak AudioWorklet). */
function run(
  proc: { process(a: Float32Array, b: Float32Array, c: Float32Array, d: Float32Array): void },
  l: Float32Array,
  r: Float32Array = l,
): [Float32Array, Float32Array] {
  const ol = new Float32Array(l.length);
  const or = new Float32Array(l.length);
  for (let i = 0; i < l.length; i += BLOCK) {
    const e = Math.min(l.length, i + BLOCK);
    proc.process(l.subarray(i, e), r.subarray(i, e), ol.subarray(i, e), or.subarray(i, e));
  }
  return [ol, or];
}

const rms = (b: Float32Array, from = 0) => {
  let s = 0;
  for (let i = from; i < b.length; i++) s += b[i]! ** 2;
  return Math.sqrt(s / (b.length - from));
};
const peakOf = (b: Float32Array) => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const db = (x: number) => 20 * Math.log10(x);

describe('pasek kanału', () => {
  it('neutralne ustawienia nie zmieniają sygnału', () => {
    const s = new StripDsp(SR);
    s.set({ ...DEFAULT_STRIP });
    const x = sine(440, 0.5, 0.2);
    const [l] = run(s, x);
    for (let i = 0; i < x.length; i++) expect(l[i]).toBeCloseTo(x[i]!, 5);
  });

  it('trim +6 dB podwaja, fader −6 dB ścisza, mute wycisza', () => {
    const s = new StripDsp(SR);
    s.set({ ...DEFAULT_STRIP, trimDb: 6 });
    let [l] = run(s, sine(440, 0.25, 0.3));
    expect(db(rms(l, 4000) / rms(sine(440, 0.25, 0.3)))).toBeCloseTo(6, 0);
    s.set({ ...DEFAULT_STRIP, volumeDb: -6 });
    [l] = run(s, sine(440, 0.5, 0.3));
    expect(db(rms(l, 4000) / rms(sine(440, 0.5, 0.3)))).toBeCloseTo(-6, 0);
    s.set({ ...DEFAULT_STRIP, mute: true });
    [l] = run(s, sine(440, 0.5, 0.3));
    expect(peakOf(l.subarray(4000))).toBe(0);
  });

  it('HPF usuwa niski bas', () => {
    const s = new StripDsp(SR);
    s.set({ ...DEFAULT_STRIP, hpf: 400 });
    const [l] = run(s, sine(40, 0.5, 0.5));
    expect(db(rms(l, 8000) / rms(sine(40, 0.5, 0.5)))).toBeLessThan(-30);
  });

  it('EQ: +6 dB na środku podbija 1 kHz', () => {
    const s = new StripDsp(SR);
    s.set({ ...DEFAULT_STRIP, mid: 6 });
    const [l] = run(s, sine(1000, 0.2, 0.3));
    expect(db(rms(l, 4000) / rms(sine(1000, 0.2, 0.3)))).toBeCloseTo(6, 0);
  });

  it('kompresor ścisza głośny sygnał bardziej niż cichy', () => {
    const loud = new StripDsp(SR);
    loud.set({ ...DEFAULT_STRIP, comp: 1 });
    const quiet = new StripDsp(SR);
    quiet.set({ ...DEFAULT_STRIP, comp: 1 });
    const [l1] = run(loud, sine(200, 0.9, 0.5));
    const [l2] = run(quiet, sine(200, 0.01, 0.5));
    const gLoud = rms(l1, 10000) / rms(sine(200, 0.9, 0.5));
    const gQuiet = rms(l2, 10000) / rms(sine(200, 0.01, 0.5));
    expect(gLoud).toBeLessThan(gQuiet);
    expect(loud.takeGr()).toBeGreaterThan(3);
  });

  it('saturacja nie przekracza ±1 przy pełnym wejściu', () => {
    const s = new StripDsp(SR);
    s.set({ ...DEFAULT_STRIP, sat: 1 });
    const [l] = run(s, sine(100, 1, 0.2));
    expect(peakOf(l)).toBeLessThanOrEqual(1.0001);
  });

  it('panorama: środek bez zmian, skrajnie lewo = tylko lewy kanał', () => {
    expect(panGains(0)[0]).toBeCloseTo(1, 6);
    expect(panGains(0)[1]).toBeCloseTo(1, 6);
    expect(panGains(-1)[0]).toBeCloseTo(1, 6);
    expect(panGains(-1)[1]).toBeCloseTo(0, 6);
  });

  it('miernik podaje szczyt i RMS', () => {
    const s = new StripDsp(SR);
    run(s, sine(500, 0.5, 0.3));
    const m = s.meter.take();
    expect(m.peakL).toBeCloseTo(0.5, 2);
    expect(m.rmsL).toBeCloseTo(0.5 / Math.SQRT2, 2);
  });
});

describe('kompresor', () => {
  it('charakterystyka: poniżej progu nic, powyżej zgodnie z ratio', () => {
    expect(Compressor.gainReduction(-30, -20, 4, 0)).toBe(0);
    expect(Compressor.gainReduction(-8, -20, 4, 0)).toBeCloseTo(9, 6);
  });
  it('mocniejsze pokrętło = niższy próg i większe ratio', () => {
    expect(compFromAmount(1).threshold).toBeLessThan(compFromAmount(0.2).threshold);
    expect(compFromAmount(1).ratio).toBeGreaterThan(compFromAmount(0.2).ratio);
  });
});

describe('master', () => {
  it('wyjście nigdy nie przekracza −1 dBFS, nawet przy bardzo głośnym miksie', () => {
    const m = new MasterDsp(SR);
    m.set({ low: 6, mid: 0, high: 6, glue: 0.5, clipDb: 6, volumeDb: 6 });
    const rng = mulberry32(1);
    const n = SR * 2;
    const l = new Float32Array(n);
    const r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const kick = i % 22050 < 2000 ? 3 * Math.sin((2 * Math.PI * 55 * i) / SR) : 0;
      l[i] = kick + (rng() * 2 - 1) * 1.5;
      r[i] = kick + (rng() * 2 - 1) * 1.5;
    }
    const [ol, or] = run(m, l, r);
    expect(Math.max(peakOf(ol), peakOf(or))).toBeLessThanOrEqual(CEILING + 1e-6);
    expect(m.takeGr()).toBeGreaterThan(1);
    expect(m.takeClipped()).toBe(true);
  });

  it('cichy sygnał przechodzi prawie bez zmian (limiter nie pracuje)', () => {
    const m = new MasterDsp(SR);
    m.set({ low: 0, mid: 0, high: 0, glue: 0, clipDb: 0, volumeDb: 0 });
    const x = sine(440, 0.3, 0.5);
    const [l] = run(m, x);
    expect(db(rms(l, 5000) / rms(x, 5000))).toBeCloseTo(0, 1);
  });

  it('soft clipper jest liniowy do 0,8 i nie przekracza 1', () => {
    expect(softClip(0.5)).toBe(0.5);
    expect(softClip(-0.8)).toBe(-0.8);
    expect(softClip(5)).toBeLessThanOrEqual(1);
    expect(softClip(1)).toBeLessThan(1);
    expect(softClip(5)).toBeGreaterThan(0.95);
  });
});

describe('miernik LUFS', () => {
  it('sinus 1 kHz o szczycie −20 dBFS w obu kanałach ≈ −20 LUFS', () => {
    const m = new LufsMeter(SR);
    const x = sine(1000, 0.1, 5);
    for (let i = 0; i < x.length; i++) m.add(x[i]!, x[i]!);
    expect(m.momentary).toBeCloseTo(-20, 0);
    expect(m.shortTerm).toBeCloseTo(-20, 0);
    expect(m.integrated).toBeCloseTo(-20, 0);
  });

  it('cisza nie zaniża wyniku zintegrowanego (bramkowanie)', () => {
    const m = new LufsMeter(SR);
    const x = sine(1000, 0.1, 3);
    for (let i = 0; i < x.length; i++) m.add(x[i]!, x[i]!);
    for (let i = 0; i < SR * 5; i++) m.add(0, 0);
    expect(m.integrated).toBeCloseTo(-20, 0);
    expect(m.momentary).toBe(-Infinity);
  });
});

describe('efekty', () => {
  it('reverb wybrzmiewa i cichnie', () => {
    const rv = new Reverb(SR);
    rv.set(0.6, 0.4);
    const imp = new Float32Array(SR * 6);
    imp[0] = 1;
    const [l, r] = run(rv, imp);
    expect(l.every(Number.isFinite) && r.every(Number.isFinite)).toBe(true);
    expect(rms(l.subarray(SR * 0.05, SR * 0.5))).toBeGreaterThan(1e-4);
    expect(rms(l.subarray(SR * 5))).toBeLessThan(rms(l.subarray(SR * 0.05, SR * 0.5)) / 100);
  });

  it('delay powtarza dokładnie w tempie, na przemian lewo i prawo', () => {
    const d = new PingPongDelay(SR);
    d.set(120, '1/8', 0.5);
    const imp = new Float32Array(SR * 2);
    imp[0] = 1;
    const [l, r] = run(d, imp, imp);
    const step = Math.round(delaySeconds(120, '1/8') * SR);
    expect(step).toBe(11025);
    expect(l[step]).toBeCloseTo(1, 6);
    expect(Math.abs(r[step]!)).toBeLessThan(1e-6);
    expect(r[step * 2]).toBeCloseTo(1, 6);
    expect(Math.abs(l[step * 3]!)).toBeGreaterThan(0);
    expect(Math.abs(l[step * 3]!)).toBeLessThan(0.5);
  });

  it('długość delayu dla wartości rytmicznych', () => {
    expect(delaySeconds(120, '1/4')).toBe(0.5);
    expect(delaySeconds(120, '3/16')).toBe(0.375);
  });
});

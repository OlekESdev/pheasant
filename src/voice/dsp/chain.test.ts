import { describe, expect, it } from 'vitest';
import { DEFAULT_VOICE_SETTINGS, VOICE_PRESETS, type VoiceClip, type VoiceSettings } from '../types';
import { applyDeess, applyEq, applyLimiter, renderVocal } from './chain';
import { mixdown, timelineEnd } from './mixdown';

const SR = 44100;
const sine = (hz: number, n: number, a = 0.5) => Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * i) / SR) * a);
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (x: Float32Array, from = 0, to = x.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / (to - from));
};
const settings = (f: (s: VoiceSettings) => void) => {
  const s = structuredClone(DEFAULT_VOICE_SETTINGS);
  f(s);
  return s;
};

describe('rack efektów', () => {
  it('filtr górnoprzepustowy wycina dudnienie, środek zostaje', () => {
    const eq = { on: true, hpf: 150, mid: 0, midFreq: 400, presence: 0, air: 0 };
    expect(rms(applyEq(sine(40, SR), SR, eq), SR / 2)).toBeLessThan(0.05);
    expect(rms(applyEq(sine(1000, SR), SR, eq), SR / 2)).toBeGreaterThan(0.33);
  });
  it('de-esser ścisza sybilanty, nie rusza głosu', () => {
    const d = { on: true, freq: 6500, threshold: -30, amount: 0.8 };
    expect(rms(applyDeess(sine(6500, SR, 0.4), SR, d), SR / 2)).toBeLessThan(rms(sine(6500, SR, 0.4)) * 0.4);
    expect(rms(applyDeess(sine(300, SR, 0.4), SR, d), SR / 2)).toBeGreaterThan(rms(sine(300, SR, 0.4)) * 0.97);
  });
  it('limiter trzyma sufit', () => {
    const x = sine(200, SR, 1.8);
    const [l, r] = applyLimiter([x, x.slice()], SR, -1);
    expect(peak(l)).toBeLessThanOrEqual(10 ** (-1 / 20) + 1e-6);
    expect(peak(r)).toBeLessThanOrEqual(10 ** (-1 / 20) + 1e-6);
  });
  it('pogłos i delay wydłużają ogon, A/B zwraca surowy dźwięk', () => {
    const x = sine(300, SR / 2);
    const s = settings((v) => {
      v.reverb.on = true;
      v.delay.on = true;
    });
    const [l] = renderVocal(x, SR, s);
    expect(l.length).toBeGreaterThan(x.length);
    expect(rms(l, x.length, x.length + SR / 4)).toBeGreaterThan(0.001);
    const [a] = renderVocal(x, SR, { ...s, bypass: true });
    expect(Array.from(a)).toEqual(Array.from(x));
  });
  it('kolejność efektów ma znaczenie, wyłączone nic nie robią', () => {
    const x = sine(500, SR / 4, 0.7);
    const a = renderVocal(x, SR, settings((v) => { v.order = ['comp', 'eq', 'deess', 'delay', 'reverb']; v.eq.mid = 12; v.eq.midFreq = 500; v.out.limiter = false; }))[0];
    const b = renderVocal(x, SR, settings((v) => { v.order = ['eq', 'comp', 'deess', 'delay', 'reverb']; v.eq.mid = 12; v.eq.midFreq = 500; v.out.limiter = false; }))[0];
    expect(Math.abs(rms(a) - rms(b))).toBeGreaterThan(0.05);
    const off = renderVocal(x, SR, settings((v) => { v.eq.on = false; v.comp.on = false; v.out.limiter = false; }))[0];
    expect(Array.from(off)).toEqual(Array.from(x));
  });
  it('każdy preset daje poprawny, niepusty dźwięk pod sufitem', () => {
    const x = Float32Array.from({ length: SR }, (_, i) => (Math.sin(i * 0.03) + 0.3 * Math.sin(i * 0.9)) * 0.4);
    for (const p of Object.values(VOICE_PRESETS)) {
      const [l, r] = renderVocal(x, SR, p(structuredClone(DEFAULT_VOICE_SETTINGS)));
      expect(l.every(Number.isFinite) && r.every(Number.isFinite)).toBe(true);
      expect(rms(l)).toBeGreaterThan(0.01);
      expect(peak(l)).toBeLessThanOrEqual(1);
    }
  });
});

describe('sklejanie klipów', () => {
  it('pozycja, fragment, rampy i głośność', () => {
    const take = Float32Array.from({ length: SR * 2 }, () => 1);
    const clip: VoiceClip = { id: 'c', takeId: 't', offset: 0.5, duration: 1, start: 2, fadeIn: 0.1, fadeOut: 0.1, gain: -6 };
    const y = mixdown([clip], new Map([['t', take]]), SR);
    expect(timelineEnd([clip])).toBe(3);
    expect(y.length).toBe(SR * 3);
    expect(y[SR]).toBe(0);
    expect(y[2 * SR]).toBeCloseTo(0, 3);
    expect(y[Math.round(2.5 * SR)]).toBeCloseTo(10 ** (-6 / 20), 4);
    expect(y[Math.round(2.05 * SR)]!).toBeLessThan(0.45);
  });
});

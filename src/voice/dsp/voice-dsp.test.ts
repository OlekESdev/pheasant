import { describe, expect, it } from 'vitest';
import { denoise } from './denoise';
import { FFT } from './fft';
import { gate } from './gate';
import { detectPitch, nearestInScale, tune } from './pitch';

const SR = 44100;
const sine = (hz: number, sec: number, amp = 0.5) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => Math.sin((2 * Math.PI * hz * i) / SR) * amp);
/** Głos syntetyczny: ton podstawowy + harmoniczne (bliżej prawdziwego wokalu niż czysty sinus). */
const voice = (hz: number, sec: number) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => {
  let s = 0;
  for (let h = 1; h <= 6; h++) s += Math.sin((2 * Math.PI * hz * h * i) / SR) / h;
  return s * 0.3;
});
const rms = (x: Float32Array, from = 0, to = x.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / Math.max(1, to - from));
};
const medianPitch = (x: Float32Array) => {
  const t = detectPitch(x, SR);
  const v = [...t.f0].filter((f) => f > 0).sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)] ?? 0;
};
let seed = 3;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

describe('FFT', () => {
  it('transformata i odwrotna wracają do sygnału, sinus trafia w swój prążek', () => {
    const f = new FFT(64);
    const re = Float64Array.from({ length: 64 }, (_, i) => Math.cos((2 * Math.PI * 5 * i) / 64));
    const im = new Float64Array(64);
    const orig = re.slice();
    f.transform(re, im);
    expect(Math.hypot(re[5]!, im[5]!)).toBeCloseTo(32, 6);
    expect(Math.hypot(re[6]!, im[6]!)).toBeLessThan(1e-9);
    f.transform(re, im, true);
    for (let i = 0; i < 64; i++) expect(re[i]).toBeCloseTo(orig[i]!, 9);
  });
});

describe('strojenie', () => {
  it('YIN rozpoznaje wysokość', () => {
    expect(medianPitch(voice(220, 0.5))).toBeCloseTo(220, 0);
    expect(medianPitch(sine(440, 0.5))).toBeCloseTo(440, 0);
  });
  it('nuta skali', () => {
    expect(nearestInScale(69.3, 9, 'minor')).toBe(69); // A w a-moll
    expect(nearestInScale(60.6, 9, 'minor')).toBe(60); // C# poza a-moll → C (bliżej niż D)
    expect(nearestInScale(61.2, 0, 'chromatic')).toBe(61);
  });
  it('fałszujący głos (ok. +35 centów) ląduje na nucie, długość bez zmian', () => {
    const off = 220 * 2 ** (0.35 / 12);
    const out = tune(voice(off, 1), SR, { root: 9, mode: 'minor', speed: 0, humanize: 0, formant: 0, shift: 0, correct: true });
    expect(out.length).toBe(Math.round(SR));
    expect(Math.abs(medianPitch(out.subarray(4410, 39690)) - 220)).toBeLessThan(2.5);
  });
  it('transpozycja o oktawę', () => {
    const out = tune(voice(200, 1), SR, { root: 0, mode: 'chromatic', speed: 0, humanize: 0, formant: 0, shift: 12, correct: false });
    expect(Math.abs(medianPitch(out.subarray(4410, 39690)) - 400)).toBeLessThan(6);
    expect(rms(out, 4410, 39690)).toBeGreaterThan(rms(voice(200, 1)) * 0.4);
  });
});

describe('odszumianie i bramka', () => {
  it('szum spada wyraźnie, ton zostaje', () => {
    const n = SR * 2;
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = noise() * 0.03 + (i > SR * 0.5 && i < SR * 1.5 ? Math.sin((2 * Math.PI * 300 * i) / SR) * 0.4 : 0);
    const y = denoise(x, { amount: 0.9, sensitivity: 0.5 });
    expect(rms(y, 0, 17640)).toBeLessThan(rms(x, 0, 17640) * 0.25);
    expect(rms(y, 30870, 57330)).toBeGreaterThan(rms(x, 30870, 57330) * 0.85);
  });
  it('bramka ścisza ciche fragmenty, głośne przepuszcza', () => {
    const x = new Float32Array(SR);
    for (let i = 0; i < SR; i++) x[i] = i < SR / 2 ? noise() * 0.002 : Math.sin(i * 0.05) * 0.5;
    const y = gate(x, SR, { threshold: -40, ratio: 20, range: 40, attack: 1, release: 50 });
    expect(rms(y, 1000, SR / 2 - 1000)).toBeLessThan(rms(x, 1000, SR / 2 - 1000) * 0.1);
    expect(rms(y, 26460, SR)).toBeGreaterThan(rms(x, 26460, SR) * 0.95);
  });
});

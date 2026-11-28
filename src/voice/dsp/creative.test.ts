import { describe, expect, it } from 'vitest';
import { DEFAULT_VOICE_SETTINGS, FX_IDS, fullOrder, VOICE_PRESETS, type PresetId } from '../types';
import { postProcess } from './chain';
import { applyChorus, applyDouble, applyFilter, applyLofi, applyPhaser, applySat } from './creative';

const SR = 44100;
const sine = (f: number, n = SR / 2, a = 0.5) => Float32Array.from({ length: n }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / SR));
const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const finite = (x: Float32Array) => x.every((v) => Number.isFinite(v));
const peak = (x: Float32Array) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);

describe('efekty kreatywne wokalu', () => {
  it('przester ogranicza szczyty i zostaje skończony', () => {
    const y = applySat(sine(220, SR / 2, 0.9), SR, { on: true, drive: 24, tone: 8000, mix: 1 });
    expect(finite(y)).toBe(true);
    expect(peak(y)).toBeLessThan(1);
  });
  it('filtr dolnoprzepustowy tłumi wysokie tony, górnoprzepustowy niskie', () => {
    const hi = sine(6000);
    const lo = sine(100);
    expect(rms(applyFilter(hi, SR, { on: true, mode: 0, freq: 500, reso: 0.7, mix: 1 }))).toBeLessThan(rms(hi) * 0.1);
    expect(rms(applyFilter(lo, SR, { on: true, mode: 1, freq: 2000, reso: 0.7, mix: 1 }))).toBeLessThan(rms(lo) * 0.1);
  });
  it('lo-fi schodkuje sygnał do mniejszej liczby poziomów', () => {
    const y = applyLofi(sine(440), SR, { on: true, bits: 4, rate: 44100, mix: 1 });
    expect(new Set(Array.from(y.slice(0, 2000)).map((v) => v.toFixed(5))).size).toBeLessThanOrEqual(17);
  });
  it('chorus i dubel robią z mono stereo', () => {
    const x = sine(330);
    for (const [l, r] of [applyChorus([x, x.slice()], SR, { on: true, rate: 1, depth: 4, mix: 0.6 }), applyDouble([x, x.slice()], SR, { on: true, width: 1, mix: 0.6 })]) {
      expect(finite(l) && finite(r)).toBe(true);
      let diff = 0;
      for (let i = 0; i < l.length; i++) diff += Math.abs(l[i]! - r[i]!);
      expect(diff / l.length).toBeGreaterThan(0.01);
    }
  });
  it('phaser jest stabilny przy mocnym sprzężeniu', () => {
    const y = applyPhaser(sine(500, SR), SR, { on: true, rate: 2, depth: 1, feedback: 0.9, mix: 1 });
    expect(finite(y)).toBe(true);
    expect(peak(y)).toBeLessThan(3);
  });
  it('każdy preset daje pełną kolejność i działa w łańcuchu', () => {
    const x = sine(220, SR / 4);
    for (const id of Object.keys(VOICE_PRESETS) as PresetId[]) {
      const s = VOICE_PRESETS[id](DEFAULT_VOICE_SETTINGS);
      expect([...s.order].sort()).toEqual([...FX_IDS].sort());
      const [l, r] = postProcess(x, SR, s);
      expect(finite(l) && finite(r), id).toBe(true);
    }
  });
  it('preset wyłącza efekty kreatywne, których nie używa', () => {
    const wild = { ...DEFAULT_VOICE_SETTINGS, sat: { ...DEFAULT_VOICE_SETTINGS.sat, on: true }, phaser: { ...DEFAULT_VOICE_SETTINGS.phaser, on: true } };
    const s = VOICE_PRESETS.clean(wild);
    expect(s.sat.on || s.phaser.on).toBe(false);
    expect(VOICE_PRESETS.psych(wild).phaser.on).toBe(true);
  });
  it('stare projekty: nowe efekty trafiają przed pogłos/echo', () => {
    const o = fullOrder(['eq', 'comp', 'deess', 'delay', 'reverb']);
    expect(o.indexOf('sat')).toBeLessThan(o.indexOf('delay'));
    expect(o).toHaveLength(FX_IDS.length);
  });
});

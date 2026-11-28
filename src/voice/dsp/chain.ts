// Pełna obróbka wokalu: odszumianie → bramka → strojenie → rack efektów (kolejność użytkownika) → wyjście.
// Ten sam kod liczy podgląd (w wątku roboczym) i eksport, więc słychać dokładnie to, co się zapisze.

import { Biquad } from '../../instruments/dsp/biquad';
import { Compressor } from '../../mixer/dsp/compressor';
import { Reverb } from '../../mixer/dsp/reverb';
import { fullOrder, STEREO_FX, type FxId, type VoiceSettings } from '../types';
import { applyChorus, applyDouble, applyFilter, applyLofi, applyPhaser, applySat } from './creative';
import { denoise } from './denoise';
import { gate } from './gate';
import { tune } from './pitch';

type Stereo = [Float32Array, Float32Array];

export function applyEq(x: Float32Array, sr: number, s: VoiceSettings['eq']): Float32Array {
  const hp1 = new Biquad(sr, 'highpass', s.hpf, 0.54);
  const hp2 = new Biquad(sr, 'highpass', s.hpf, 1.31); // razem 24 dB/okt.
  const mid = new Biquad(sr, 'peaking', s.midFreq, 1, s.mid);
  const pres = new Biquad(sr, 'peaking', 4200, 0.9, s.presence);
  const air = new Biquad(sr, 'highshelf', 12000, 0.7, s.air);
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = air.process(pres.process(mid.process(hp2.process(hp1.process(x[i]!)))));
  return out;
}

export function applyComp(x: Float32Array, sr: number, s: VoiceSettings['comp']): Float32Array {
  const c = new Compressor(sr);
  c.set({ threshold: s.threshold, ratio: s.ratio, attack: s.attack / 1000, release: s.release / 1000, makeup: s.makeup });
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i]! * c.process(Math.abs(x[i]!));
  return out;
}

/** De-esser: wykrywa sybilanty („s”, „sz”) w paśmie i ścisza tylko górę pasma, gdy jest za głośno. */
export function applyDeess(x: Float32Array, sr: number, s: VoiceSettings['deess']): Float32Array {
  const det = new Biquad(sr, 'bandpass', s.freq, 1.4);
  const split = new Biquad(sr, 'lowpass', s.freq * 0.6, 0.6); // góra = sygnał − dół (dokładne dopełnienie)
  const atk = 1 - Math.exp(-1 / (0.0008 * sr));
  const rel = 1 - Math.exp(-1 / (0.06 * sr));
  const maxGr = s.amount * 18;
  let env = 0;
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const d = Math.abs(det.process(v));
    env += (d - env) * (d > env ? atk : rel);
    const lvl = 20 * Math.log10(env + 1e-9);
    const gr = Math.min(maxGr, Math.max(0, (lvl - s.threshold) * 0.75));
    const lo = split.process(v);
    out[i] = lo + (v - lo) * 10 ** (-gr / 20);
  }
  return out;
}

export function applyReverb([l, r]: Stereo, sr: number, s: VoiceSettings['reverb']): Stereo {
  const rv = new Reverb(sr);
  rv.set(s.size, s.damp);
  const tail = Math.round(sr * (1 + s.size * 2));
  const inL = new Float32Array(l.length + tail);
  const inR = new Float32Array(l.length + tail);
  inL.set(l);
  inR.set(r);
  const wl = new Float32Array(inL.length);
  const wr = new Float32Array(inL.length);
  rv.process(inL, inR, wl, wr);
  const dry = Math.cos((s.mix * Math.PI) / 2);
  const wet = Math.sin((s.mix * Math.PI) / 2);
  for (let i = 0; i < inL.length; i++) {
    wl[i] = inL[i]! * dry + wl[i]! * wet;
    wr[i] = inR[i]! * dry + wr[i]! * wet;
  }
  return [wl, wr];
}

/** Delay ping-pong (czas w sekundach), powtórzenia lekko przyciemnione. */
export function applyDelay([l, r]: Stereo, sr: number, s: VoiceSettings['delay']): Stereo {
  const d = Math.max(1, Math.round(s.time * sr));
  const fb = Math.min(0.9, Math.max(0, s.feedback));
  const repeats = fb > 0 ? Math.ceil(Math.log(0.001) / Math.log(fb)) : 1;
  const len = l.length + d * Math.min(40, repeats + 1);
  const bl = new Float32Array(len);
  const br = new Float32Array(len);
  const ol = new Float32Array(len);
  const or = new Float32Array(len);
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < len; i++) {
    const x = ((l[i] ?? 0) + (r[i] ?? 0)) * 0.5;
    const dl = i >= d ? bl[i - d]! : 0;
    const dr = i >= d ? br[i - d]! : 0;
    lpL += 0.4 * (dr - lpL);
    lpR += 0.4 * (dl - lpR);
    bl[i] = x + lpL * fb;
    br[i] = lpR;
    ol[i] = (l[i] ?? 0) + dl * s.mix;
    or[i] = (r[i] ?? 0) + dr * s.mix;
  }
  return [ol, or];
}

/** Limiter z wyprzedzeniem 2 ms + twardy sufit (bezpiecznik). */
export function applyLimiter([l, r]: Stereo, sr: number, ceilingDb: number): Stereo {
  const ceil = 10 ** (ceilingDb / 20);
  const look = Math.max(1, Math.round(0.002 * sr));
  const n = l.length;
  const req = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(l[i]!), Math.abs(r[i]!));
    req[i] = p > ceil ? ceil / p : 1;
  }
  // minimum w oknie wyprzedzenia (prosto: przesuwane okno)
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = 1;
    for (let j = i; j < Math.min(n, i + look); j++) if (req[j]! < m) m = req[j]!;
    need[i] = m;
  }
  const atk = 1 - Math.exp(-1 / (0.0005 * sr));
  const rel = 1 - Math.exp(-1 / (0.08 * sr));
  let g = 1;
  const ol = new Float32Array(n);
  const or = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = need[i]!;
    g += (t - g) * (t < g ? atk : rel);
    const gg = Math.min(g, t);
    ol[i] = Math.max(-ceil, Math.min(ceil, l[i]! * gg));
    or[i] = Math.max(-ceil, Math.min(ceil, r[i]! * gg));
  }
  return [ol, or];
}

/** Część „przed rackiem” (najcięższa: odszumianie i strojenie) — liczona osobno, by ruch pokrętłem efektu był szybki. */
export function preProcess(x: Float32Array, sr: number, s: VoiceSettings): Float32Array {
  let y = x;
  if (s.denoise.on) y = denoise(y, { amount: s.denoise.amount, sensitivity: s.denoise.sensitivity });
  if (s.gate.on) y = gate(y, sr, s.gate);
  if (s.tune.on || s.tune.shift !== 0 || s.tune.formant !== 0) {
    y = tune(y, sr, { ...s.tune, correct: s.tune.on });
  }
  return y;
}

function monoFx(id: FxId, v: Float32Array, sr: number, s: VoiceSettings): Float32Array {
  switch (id) {
    case 'eq':
      return applyEq(v, sr, s.eq);
    case 'comp':
      return applyComp(v, sr, s.comp);
    case 'deess':
      return applyDeess(v, sr, s.deess);
    case 'sat':
      return applySat(v, sr, s.sat);
    case 'filter':
      return applyFilter(v, sr, s.filter);
    case 'lofi':
      return applyLofi(v, sr, s.lofi);
    case 'phaser':
      return applyPhaser(v, sr, s.phaser);
    default:
      return v;
  }
}

function stereoFx(id: FxId, x: Stereo, sr: number, s: VoiceSettings): Stereo {
  switch (id) {
    case 'reverb':
      return applyReverb(x, sr, s.reverb);
    case 'delay':
      return applyDelay(x, sr, s.delay);
    case 'chorus':
      return applyChorus(x, sr, s.chorus);
    case 'double':
      return applyDouble(x, sr, s.double);
    default:
      return x;
  }
}

export function postProcess(x: Float32Array, sr: number, s: VoiceSettings): Stereo {
  let mono: Float32Array | null = x;
  let st: Stereo | null = null;
  const toStereo = (): Stereo => st ?? [mono!, mono!.slice()];
  for (const id of fullOrder(s.order)) {
    if (!s[id]?.on) continue;
    if (STEREO_FX.includes(id)) {
      st = stereoFx(id, toStereo(), sr, s);
      mono = null;
      continue;
    }
    const f = (v: Float32Array) => monoFx(id, v, sr, s);
    if (st) st = [f(st[0]), f(st[1])];
    else mono = f(mono!);
  }
  let out = toStereo();
  const g = 10 ** (s.out.gain / 20);
  if (g !== 1) out = [out[0].map((v) => v * g), out[1].map((v) => v * g)];
  if (s.out.limiter) out = applyLimiter(out, sr, s.out.ceiling);
  return out;
}

export function renderVocal(x: Float32Array, sr: number, s: VoiceSettings): Stereo {
  if (s.bypass) return [x.slice(), x.slice()];
  return postProcess(preProcess(x, sr, s), sr, s);
}

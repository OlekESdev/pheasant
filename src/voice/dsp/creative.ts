// Efekty kreatywne wokalu: przester, filtr, lo-fi, chorus, dubel, phaser.
// Wszystkie liczone „offline” na całym nagraniu — ten sam kod dla podglądu i eksportu.

import { Biquad } from '../../instruments/dsp/biquad';
import type { VoiceSettings } from '../types';

type Stereo = [Float32Array, Float32Array];

const mixDry = (dry: number, wet: number, mix: number) => dry * (1 - mix) + wet * mix;

/** Przester: miękkie obcięcie (tanh) z wyrównaną głośnością, potem filtr barwy. */
export function applySat(x: Float32Array, sr: number, s: VoiceSettings['sat']): Float32Array {
  const g = 10 ** (s.drive / 20);
  const norm = 1 / Math.tanh(g);
  const tone = new Biquad(sr, 'lowpass', s.tone, 0.7);
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    // lekka asymetria = parzyste harmoniczne („ciepło” jak lampa)
    const w = tone.process(Math.tanh(g * v + 0.08 * g * v * v) * norm * 0.7);
    out[i] = mixDry(v, w, s.mix);
  }
  return out;
}

/** Filtr z rezonansem: 0 = dolnoprzepustowy, 1 = górnoprzepustowy, 2 = pasmowy. */
export function applyFilter(x: Float32Array, sr: number, s: VoiceSettings['filter']): Float32Array {
  const type = s.mode === 1 ? 'highpass' : s.mode === 2 ? 'bandpass' : 'lowpass';
  const a = new Biquad(sr, type, s.freq, s.reso);
  const b = new Biquad(sr, type, s.freq, Math.SQRT1_2);
  // pasmowy jest cichszy — dorównujemy głośność
  const comp = s.mode === 2 ? Math.max(1, Math.sqrt(s.reso) * 1.6) : 1;
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = mixDry(x[i]!, b.process(a.process(x[i]!)) * comp, s.mix);
  return out;
}

/** Lo-fi: zmniejszenie liczby bitów i częstotliwości próbkowania (sample & hold). */
export function applyLofi(x: Float32Array, sr: number, s: VoiceSettings['lofi']): Float32Array {
  const levels = 2 ** Math.round(s.bits - 1);
  const step = Math.max(1, sr / Math.max(1000, s.rate));
  const out = new Float32Array(x.length);
  let held = 0;
  let acc = step;
  for (let i = 0; i < x.length; i++) {
    acc += 1;
    if (acc >= step) {
      acc -= step;
      held = Math.round(x[i]! * levels) / levels;
    }
    out[i] = mixDry(x[i]!, held, s.mix);
  }
  return out;
}

/** Odczyt z bufora z ułamkowym opóźnieniem (interpolacja liniowa). */
function tap(buf: Float32Array, pos: number): number {
  if (pos < 0) return 0;
  const i = Math.floor(pos);
  const f = pos - i;
  return (buf[i] ?? 0) * (1 - f) + (buf[i + 1] ?? 0) * f;
}

/** Chorus: dwie modulowane kopie (lewa i prawa w przeciwnej fazie). */
export function applyChorus([l, r]: Stereo, sr: number, s: VoiceSettings['chorus']): Stereo {
  const mono = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) mono[i] = (l[i]! + r[i]!) * 0.5;
  const base = 0.014 * sr;
  const depth = (s.depth / 1000) * sr;
  const w = (2 * Math.PI * s.rate) / sr;
  const ol = new Float32Array(l.length);
  const or = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) {
    const m = Math.sin(w * i);
    const wl = tap(mono, i - base - depth * (0.5 + 0.5 * m));
    const wr = tap(mono, i - base - depth * (0.5 - 0.5 * m) - 0.003 * sr);
    ol[i] = mixDry(l[i]!, wl, s.mix * 0.8) + wl * s.mix * 0.2;
    or[i] = mixDry(r[i]!, wr, s.mix * 0.8) + wr * s.mix * 0.2;
  }
  return [ol, or];
}

/** Dubel: dwie kopie z różnym, lekko „pływającym” opóźnieniem, rozłożone na boki. */
export function applyDouble([l, r]: Stereo, sr: number, s: VoiceSettings['double']): Stereo {
  const mono = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) mono[i] = (l[i]! + r[i]!) * 0.5;
  const dL = 0.011 * sr;
  const dR = 0.019 * sr;
  const wobble = 0.0012 * sr;
  const w1 = (2 * Math.PI * 0.21) / sr;
  const w2 = (2 * Math.PI * 0.33) / sr;
  // lekko inna barwa kopii, żeby nie brzmiały jak echo
  const tL = new Biquad(sr, 'peaking', 2500, 0.8, -2);
  const tR = new Biquad(sr, 'peaking', 1200, 0.8, -2);
  const ol = new Float32Array(l.length);
  const or = new Float32Array(l.length);
  const side = s.width;
  for (let i = 0; i < l.length; i++) {
    const a = tL.process(tap(mono, i - dL - wobble * (1 + Math.sin(w1 * i))));
    const b = tR.process(tap(mono, i - dR - wobble * (1 + Math.sin(w2 * i + 1.3))));
    const wetL = a * (0.5 + side * 0.5) + b * (0.5 - side * 0.5);
    const wetR = b * (0.5 + side * 0.5) + a * (0.5 - side * 0.5);
    ol[i] = l[i]! * (1 - s.mix * 0.5) + wetL * s.mix;
    or[i] = r[i]! * (1 - s.mix * 0.5) + wetR * s.mix;
  }
  return [ol, or];
}

/** Phaser: 4 filtry wszechprzepustowe z wolno zmienianą częstotliwością i sprzężeniem. */
export function applyPhaser(x: Float32Array, sr: number, s: VoiceSettings['phaser']): Float32Array {
  const stages = 4;
  const zx = new Float64Array(stages);
  const zy = new Float64Array(stages);
  const w = (2 * Math.PI * s.rate) / sr;
  const fb = Math.min(0.9, Math.max(0, s.feedback));
  const out = new Float32Array(x.length);
  let last = 0;
  for (let i = 0; i < x.length; i++) {
    const lfo = 0.5 + 0.5 * Math.sin(w * i);
    const f = 200 * Math.pow(16, lfo * s.depth); // 200 Hz … 3,2 kHz
    const t = Math.tan((Math.PI * Math.min(f, sr * 0.45)) / sr);
    const a = (t - 1) / (t + 1);
    let v = x[i]! + last * fb;
    for (let k = 0; k < stages; k++) {
      const y = a * v + zx[k]! - a * zy[k]!;
      zx[k] = v;
      zy[k] = y;
      v = y;
    }
    last = v;
    out[i] = mixDry(x[i]!, (x[i]! + v) * 0.5 * 1.4, s.mix);
  }
  return out;
}

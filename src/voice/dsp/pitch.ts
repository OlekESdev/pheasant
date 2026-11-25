// Strojenie wokalu (efekt „Auto-Tune”): wykrywanie wysokości (YIN) + przesuwanie wysokości metodą PSOLA,
// która zachowuje formanty (barwę głosu); osobne pokrętło przesuwa formanty.

import type { ScaleMode } from '../types';

const HOP = 512;
const MIN_F = 70;
const MAX_F = 1000;

export interface PitchTrack {
  hop: number;
  /** Częstotliwość w Hz dla każdej ramki; 0 = brak tonu (szum, spółgłoska, cisza). */
  f0: Float32Array;
}

/**
 * Wykrywanie wysokości metodą YIN (de Cheveigné & Kawahara). Liczone na sygnale zmniejszonym 2×
 * (głos mieści się poniżej 11 kHz), a szukanie kończy się na pierwszym dołku — kilka razy szybciej.
 */
export function detectPitch(x: Float32Array, sr: number, hop = HOP): PitchTrack {
  const D = sr > 32000 ? 2 : 1;
  const dsr = sr / D;
  const y = new Float32Array(Math.floor(x.length / D));
  for (let i = 0; i < y.length; i++) {
    let s = 0;
    for (let k = 0; k < D; k++) s += x[i * D + k]!;
    y[i] = s / D;
  }
  const maxTau = Math.floor(dsr / MIN_F);
  const minTau = Math.max(2, Math.floor(dsr / MAX_F));
  const W = maxTau;
  const frames = Math.max(0, Math.floor((x.length - (W + maxTau) * D) / hop) + 1);
  const f0 = new Float32Array(frames);
  const d = new Float64Array(maxTau + 2);
  for (let f = 0; f < frames; f++) {
    const pos = Math.floor((f * hop) / D);
    let energy = 0;
    for (let i = 0; i < W; i++) energy += y[pos + i]! * y[pos + i]!;
    if (energy / W < 1e-6) continue; // cisza
    d[0] = 1;
    let running = 0;
    let tauFound = -1;
    for (let tau = 1; tau <= maxTau; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) {
        const diff = y[pos + i]! - y[pos + i + tau]!;
        s += diff * diff;
      }
      running += s;
      d[tau] = running > 0 ? (s * tau) / running : 1;
      if (tau > minTau && d[tau - 1]! < 0.15 && d[tau - 1]! <= d[tau]! && d[tau - 1]! <= d[tau - 2]!) {
        tauFound = tau - 1;
        break;
      }
    }
    if (tauFound < 0) continue;
    // interpolacja paraboliczna
    const a = d[tauFound - 1]!;
    const b = d[tauFound]!;
    const c = d[tauFound + 1]!;
    const den = a - 2 * b + c;
    const t = den !== 0 ? tauFound + (0.5 * (a - c)) / den : tauFound;
    f0[f] = dsr / t;
  }
  // usuń pojedyncze „skoki” (mediana z 3 ramek)
  const out = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    const v = [f0[f - 1] ?? 0, f0[f]!, f0[f + 1] ?? 0].sort((p, q) => p - q);
    out[f] = f0[f]! > 0 ? (v[1]! > 0 ? v[1]! : f0[f]!) : 0;
  }
  return { hop, f0: out };
}

const SCALES: Record<ScaleMode, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

/** Najbliższa nuta skali (w półtonach MIDI, z ułamkiem na wejściu). */
export function nearestInScale(midi: number, root: number, mode: ScaleMode): number {
  const pcs = SCALES[mode].map((p) => (p + root) % 12);
  let best = Math.round(midi);
  let dist = Infinity;
  for (let n = Math.floor(midi) - 2; n <= Math.ceil(midi) + 2; n++) {
    if (!pcs.includes(((n % 12) + 12) % 12)) continue;
    const dd = Math.abs(n - midi);
    if (dd < dist) {
      dist = dd;
      best = n;
    }
  }
  return best;
}

export interface TuneOptions {
  root: number;
  mode: ScaleMode;
  /** Czas dojścia do nuty w ms (0 = twarde strojenie, efekt „robota”). */
  speed: number;
  /** 0…1: zostawia naturalne wibrato i drobne wahania. */
  humanize: number;
  /** Przesunięcie formantów w półtonach (barwa: wyżej = „dziecięcy”, niżej = „głęboki”). */
  formant: number;
  /** Transpozycja całości w półtonach. */
  shift: number;
  /** Czy korygować do skali (false = tylko transpozycja/formant). */
  correct: boolean;
}

/** Krzywa przesunięcia (w półtonach) dla każdej ramki. */
export function correctionCurve(track: PitchTrack, sr: number, o: TuneOptions): Float32Array {
  const n = track.f0.length;
  const corr = new Float32Array(n);
  const frameSec = track.hop / sr;
  const a = o.speed <= 0 ? 1 : 1 - Math.exp(-frameSec / (o.speed / 1000));
  const sm = 1 - Math.exp(-frameSec / 0.12); // średnia „środkowa” wysokość nuty (bez wibrata)
  let smooth = 0;
  let applied = 0;
  let midiAvg = 0;
  let prevVoiced = false;
  for (let f = 0; f < n; f++) {
    const hz = track.f0[f]!;
    if (hz <= 0 || !o.correct) {
      prevVoiced = false;
      applied *= 0.9;
      corr[f] = o.shift + (o.correct ? applied : 0);
      continue;
    }
    const midi = 69 + 12 * Math.log2(hz / 440);
    if (!prevVoiced) {
      midiAvg = midi;
      smooth = 0;
    }
    midiAvg += (midi - midiAvg) * sm;
    const basis = o.humanize * midiAvg + (1 - o.humanize) * midi;
    const target = nearestInScale(midiAvg, o.root, o.mode);
    const want = target - basis;
    smooth = prevVoiced ? smooth + (want - smooth) * a : want;
    applied = smooth;
    prevVoiced = true;
    corr[f] = o.shift + applied;
  }
  return corr;
}

/**
 * PSOLA: znaczniki okresów w oryginale, ziarna (2 okresy, okno Hanna) układane co nowy okres.
 * Długość nagrania się nie zmienia. `formant` resampluje ziarna (zmiana barwy bez zmiany wysokości).
 */
export function psola(x: Float32Array, sr: number, track: PitchTrack, shiftSemis: Float32Array, formant = 0): Float32Array {
  const n = x.length;
  const out = new Float32Array(n);
  const norm = new Float32Array(n);
  const periodAt = (pos: number) => {
    const f = Math.min(track.f0.length - 1, Math.max(0, Math.floor(pos / track.hop)));
    const hz = track.f0[f] ?? 0;
    return hz > 0 ? sr / hz : Math.round(sr * 0.008);
  };
  const shiftAt = (pos: number) => {
    const f = Math.min(shiftSemis.length - 1, Math.max(0, Math.floor(pos / track.hop)));
    return shiftSemis[f] ?? 0;
  };
  // znaczniki analizy: co okres, dociągnięte do lokalnego szczytu sygnału
  const marks: number[] = [];
  let t = 0;
  while (t < n) {
    const T = periodAt(t);
    const lo = Math.max(0, Math.round(t - T * 0.25));
    const hi = Math.min(n - 1, Math.round(t + T * 0.25));
    let best = Math.round(t);
    let bv = -1;
    if (track.f0[Math.floor(t / track.hop)]! > 0) {
      for (let i = lo; i <= hi; i++) {
        const v = Math.abs(x[i]!);
        if (v > bv) {
          bv = v;
          best = i;
        }
      }
    }
    marks.push(Math.max(marks.length ? marks[marks.length - 1]! + 1 : 0, best));
    t = Math.max(t + 1, best) + T * (marks.length > 1 ? 1 : 0.5);
    if (marks.length > n) break;
  }
  if (!marks.length) return x.slice();
  const fr = 2 ** (formant / 12);
  let ts = 0;
  let k = 0;
  while (ts < n) {
    while (k + 1 < marks.length && Math.abs(marks[k + 1]! - ts) <= Math.abs(marks[k]! - ts)) k++;
    const m = marks[k]!;
    const T = periodAt(m);
    const ratio = 2 ** (shiftAt(m) / 12);
    const half = Math.max(2, Math.round(T / fr));
    for (let j = -half; j < half; j++) {
      const o = Math.round(ts) + j;
      if (o < 0 || o >= n) continue;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * j) / half);
      const srcPos = m + j * fr;
      const i0 = Math.floor(srcPos);
      const fracp = srcPos - i0;
      const s = (x[i0] ?? 0) * (1 - fracp) + (x[i0 + 1] ?? 0) * fracp;
      out[o]! += s * w;
      norm[o]! += w;
    }
    ts += Math.max(1, T / ratio);
  }
  for (let i = 0; i < n; i++) out[i] = norm[i]! > 0.05 ? out[i]! / Math.max(norm[i]!, 1) : out[i]!;
  return out;
}

export function tune(x: Float32Array, sr: number, o: TuneOptions): Float32Array {
  if (!o.correct && o.shift === 0 && o.formant === 0) return x.slice();
  const track = detectPitch(x, sr);
  const curve = correctionCurve(track, sr, o);
  return psola(x, sr, track, curve, o.formant);
}

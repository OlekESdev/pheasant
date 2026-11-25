import { FFT, hann } from './fft';

// Redukcja szumu (odejmowanie widmowe z wygładzaniem). Profil szumu: podany albo wyznaczony
// automatycznie z najcichszych fragmentów nagrania (oddechy, przerwy między frazami).

const N = 2048;
const HOP = 512;

export interface DenoiseOptions {
  /** 0…1: jak mocno tłumić szum (maks. ok. 30 dB). */
  amount: number;
  /** 0…1: jak łatwo uznać dźwięk za szum (wyżej = agresywniej). */
  sensitivity: number;
  /** Gotowy profil (średnie widmo szumu); bez niego — wyznaczany z nagrania. */
  profile?: Float64Array;
}

/** Średnie widmo amplitudowe z najcichszych 15% ramek. */
export function noiseProfile(x: Float32Array): Float64Array {
  const fft = new FFT(N);
  const w = hann(N);
  const frames: { e: number; mag: Float64Array }[] = [];
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let pos = 0; pos + N <= x.length; pos += HOP) {
    let e = 0;
    for (let i = 0; i < N; i++) {
      const v = (x[pos + i] ?? 0) * w[i]!;
      re[i] = v;
      im[i] = 0;
      e += v * v;
    }
    fft.transform(re, im);
    const mag = new Float64Array(N / 2 + 1);
    for (let k = 0; k <= N / 2; k++) mag[k] = Math.hypot(re[k]!, im[k]!);
    frames.push({ e, mag });
  }
  const prof = new Float64Array(N / 2 + 1);
  if (!frames.length) return prof;
  frames.sort((a, b) => a.e - b.e);
  const take = frames.slice(0, Math.max(1, Math.round(frames.length * 0.15)));
  for (const f of take) for (let k = 0; k <= N / 2; k++) prof[k]! += f.mag[k]! / take.length;
  return prof;
}

export function denoise(x: Float32Array, opts: DenoiseOptions): Float32Array {
  if (x.length < N) return x.slice();
  const profile = opts.profile ?? noiseProfile(x);
  const fft = new FFT(N);
  const w = hann(N);
  const out = new Float32Array(x.length);
  const norm = new Float32Array(x.length);
  const floor = 10 ** (-(opts.amount * 30) / 20);
  const over = 1 + opts.sensitivity * 3; // nadmierne odejmowanie
  const prevGain = new Float64Array(N / 2 + 1).fill(1);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const gain = new Float64Array(N / 2 + 1);
  for (let pos = 0; pos < x.length; pos += HOP) {
    for (let i = 0; i < N; i++) {
      re[i] = (x[pos + i] ?? 0) * w[i]!;
      im[i] = 0;
    }
    fft.transform(re, im);
    for (let k = 0; k <= N / 2; k++) {
      const mag = Math.hypot(re[k]!, im[k]!);
      const noise = profile[k]! * over;
      // odejmowanie mocy: prążki poniżej (wzmocnionego) profilu szumu idą do „podłogi”
      const r = noise / (mag + 1e-12);
      let g = Math.sqrt(Math.max(0, 1 - r * r));
      g = floor + (1 - floor) * g;
      // szybkie otwieranie, wolniejsze zamykanie (mniej „bulgotania”)
      g = g > prevGain[k]! ? g : prevGain[k]! * 0.7 + g * 0.3;
      gain[k] = g;
    }
    for (let k = 0; k <= N / 2; k++) {
      const g = (gain[Math.max(0, k - 1)]! + gain[k]! * 2 + gain[Math.min(N / 2, k + 1)]!) / 4;
      prevGain[k] = gain[k]!;
      re[k] = re[k]! * g;
      im[k] = im[k]! * g;
      if (k > 0 && k < N / 2) {
        re[N - k] = re[k]!;
        im[N - k] = -im[k]!;
      }
    }
    fft.transform(re, im, true);
    for (let i = 0; i < N && pos + i < x.length; i++) {
      out[pos + i]! += re[i]! * w[i]!;
      norm[pos + i]! += w[i]! * w[i]!;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = norm[i]! > 1e-3 ? out[i]! / norm[i]! : 0;
  return out;
}

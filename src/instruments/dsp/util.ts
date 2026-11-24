export const dbToGain = (db: number): number => 10 ** (db / 20);
export const gainToDb = (g: number): number => (g <= 0 ? -Infinity : 20 * Math.log10(g));
export const midiToFreq = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/** Miękkie nasycenie; drive = 1 to prawie czysto, wyżej coraz mocniejszy przester. Wynik w zakresie ±1. */
export function softClip(x: number, drive: number): number {
  const d = Math.max(drive, 1e-3);
  const y = Math.tanh(x * d) / Math.tanh(d);
  return y > 1 ? 1 : y < -1 ? -1 : y;
}

/** Obwiednia wykładnicza: 1 na starcie, −60 dB po czasie `decay` sekund. */
export function expEnv(t: number, decay: number): number {
  return Math.exp((-6.907755 * t) / Math.max(decay, 1e-4));
}

/** Szczyt sygnału (wartość bezwzględna). */
export function peak(buf: Float32Array): number {
  let p = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i] ?? 0);
    if (a > p) p = a;
  }
  return p;
}

/** Normalizuje szczyt do podanej wartości (domyślnie −1 dBFS). */
export function normalize(buf: Float32Array, target = 0.891): Float32Array {
  const p = peak(buf);
  if (p > 0) {
    const g = target / p;
    for (let i = 0; i < buf.length; i++) buf[i] = (buf[i] ?? 0) * g;
  }
  return buf;
}

/** Krótkie wyciszenie początku i końca, żeby nie było trzasków. */
export function applyFades(buf: Float32Array, sampleRate: number, inMs = 0.5, outMs = 8): Float32Array {
  const fi = Math.min(buf.length, Math.round((inMs / 1000) * sampleRate));
  for (let i = 0; i < fi; i++) buf[i] = (buf[i] ?? 0) * (i / fi);
  const fo = Math.min(buf.length, Math.round((outMs / 1000) * sampleRate));
  for (let i = 0; i < fo; i++) {
    const idx = buf.length - 1 - i;
    buf[idx] = (buf[idx] ?? 0) * (i / fo);
  }
  return buf;
}

/** Zastępuje NaN/Infinity zerem (bezpiecznik). */
export function sanitize(buf: Float32Array): Float32Array {
  for (let i = 0; i < buf.length; i++) if (!Number.isFinite(buf[i] ?? 0)) buf[i] = 0;
  return buf;
}

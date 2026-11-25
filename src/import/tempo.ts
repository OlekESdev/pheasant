// Wykrywanie tempa nagrania (np. gotowego bitu w MP3) i cięcie go na takty. Bez bibliotek.

export interface TempoResult {
  bpm: number;
  /** Pierwsze uderzenie „raz” (sekundy od początku). */
  offset: number;
  /** 0…1: jak wyraźny jest rytm. */
  confidence: number;
}

const HOP = 441; // 10 ms przy 44,1 kHz

/** Siła uderzeń w kolejnych oknach (wzrost energii). */
function onsetEnvelope(data: Float32Array, sr: number): { env: Float32Array; rate: number } {
  const hop = Math.max(1, Math.round((HOP * sr) / 44100));
  const frames = Math.floor(data.length / hop);
  const energy = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0;
    const o = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = data[o + i] ?? 0;
      s += v * v;
    }
    energy[f] = Math.log10(s / hop + 1e-9);
  }
  const env = new Float32Array(frames);
  for (let f = 1; f < frames; f++) env[f] = Math.max(0, energy[f]! - energy[f - 1]!);
  // usuń średnią lokalną, żeby głośne fragmenty nie dominowały
  let mean = 0;
  for (const v of env) mean += v;
  mean /= Math.max(1, frames);
  for (let f = 0; f < frames; f++) env[f] = Math.max(0, env[f]! - mean);
  return { env, rate: sr / hop };
}

export function detectTempo(data: Float32Array, sr: number, minBpm = 60, maxBpm = 180): TempoResult | null {
  // do analizy wystarczy pierwsze 90 s
  const slice = data.length > sr * 90 ? data.subarray(0, sr * 90) : data;
  const { env, rate } = onsetEnvelope(slice, sr);
  if (env.length < rate * 4) return null;
  const minLag = Math.floor((60 / maxBpm) * rate);
  const maxLag = Math.ceil((60 / minBpm) * rate);
  const ac = new Float32Array(maxLag + 2);
  let zero = 0;
  for (let i = 0; i < env.length; i++) zero += env[i]! * env[i]!;
  if (zero <= 0) return null;
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let s = 0;
    for (let i = 0; i + lag < env.length; i++) s += env[i]! * env[i + lag]!;
    ac[lag] = s / zero;
  }
  // preferencja typowych temp (ok. 100 BPM), wzmocnienie o wielokrotności (2× i 4× okres)
  let best = minLag;
  let bestScore = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = (60 * rate) / lag;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 100) / 0.9) ** 2);
    const harm = ac[lag]! + 0.5 * (ac[lag * 2] ?? 0) + 0.25 * (ac[Math.round(lag / 2)] ?? 0);
    const score = harm * (0.6 + 0.4 * prior);
    if (score > bestScore) {
      bestScore = score;
      best = lag;
    }
  }
  // dokładniejsza pozycja szczytu (parabola)
  const y0 = ac[best - 1] ?? 0;
  const y1 = ac[best]!;
  const y2 = ac[best + 1] ?? 0;
  const den = y0 - 2 * y1 + y2;
  const shift = den !== 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / den)) : 0;
  const period = best + shift;
  let bpm = (60 * rate) / period;
  while (bpm < 70) bpm *= 2;
  while (bpm > 165) bpm /= 2;
  const beat = (60 / bpm) * rate;

  // faza: przesunięcie, przy którym uderzenia w siatce są najmocniejsze
  let bestOff = 0;
  let bestSum = -1;
  for (let o = 0; o < beat; o++) {
    let s = 0;
    for (let t = o; t < env.length; t += beat) s += env[Math.round(t)] ?? 0;
    if (s > bestSum) {
      bestSum = s;
      bestOff = o;
    }
  }
  // „raz” = najmocniejsze z czterech uderzeń taktu
  let barOff = bestOff;
  let barSum = -1;
  for (let k = 0; k < 4; k++) {
    const o = bestOff + k * beat;
    let s = 0;
    for (let t = o; t < env.length; t += beat * 4) s += env[Math.round(t)] ?? 0;
    if (s > barSum) {
      barSum = s;
      barOff = o;
    }
  }
  const confidence = Math.max(0, Math.min(1, (ac[best] ?? 0) * 2));
  return { bpm: Math.round(bpm * 10) / 10, offset: (barOff % (beat * 4)) / rate, confidence };
}

/** Cięcie na takty od pierwszego „raz” (najwyżej 64 kawałki — przy długim utworze po 2 lub 4 takty). */
export function barSlices(duration: number, bpm: number, offset: number, max = 64): number[] {
  const bar = (60 / bpm) * 4;
  if (duration <= 0 || bar <= 0) return [0];
  const bars = Math.max(1, Math.floor((duration - offset) / bar + 0.01));
  let per = 1;
  while (bars / per > max - 1) per *= 2;
  const out: number[] = [];
  if (offset > 0.08) out.push(0);
  for (let b = 0; b < bars && out.length < max; b += per) out.push((offset + b * bar) / duration);
  return out.length ? out : [0];
}

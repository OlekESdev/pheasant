// Cięcie próbek: równo (siatka) albo w miejscach uderzeń (transjentów).

/** Równe kawałki, np. 8 → [0, 0.125, 0.25, …]. */
export function gridSlices(count: number): number[] {
  const n = Math.max(1, Math.min(64, Math.round(count)));
  return Array.from({ length: n }, (_, i) => i / n);
}

export interface OnsetOptions {
  /** Maksymalna liczba kawałków. */
  maxSlices?: number;
  /** Minimalny odstęp między cięciami (s). */
  minGap?: number;
  /** 0…1: wyżej = więcej cięć. */
  sensitivity?: number;
}

/**
 * Wykrywa początki dźwięków (np. uderzenia akordów) i zwraca je jako ułamki długości (0…1).
 * Zawsze zawiera 0. Metoda: wzrost energii w krótkich oknach (w dB) powyżej progu adaptacyjnego.
 */
export function detectOnsets(data: Float32Array, sampleRate: number, opts: OnsetOptions = {}): number[] {
  const maxSlices = opts.maxSlices ?? 16;
  const minGap = opts.minGap ?? 0.09;
  const sens = Math.min(1, Math.max(0, opts.sensitivity ?? 0.5));
  const hop = 256;
  const win = 512;
  const frames = Math.max(0, Math.floor((data.length - win) / hop));
  if (frames < 3) return [0];

  const energy = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0;
    const off = f * hop;
    for (let i = 0; i < win; i++) {
      const v = data[off + i] ?? 0;
      s += v * v;
    }
    energy[f] = 10 * Math.log10(s / win + 1e-10);
  }
  const flux = new Float32Array(frames);
  for (let f = 2; f < frames; f++) {
    // porównanie z oknem sprzed dwóch klatek: wyraźniejsze przy wolniejszych atakach
    flux[f] = Math.max(0, energy[f]! - Math.min(energy[f - 1]!, energy[f - 2]!));
  }
  let mean = 0;
  for (const v of flux) mean += v;
  mean /= frames;
  let variance = 0;
  for (const v of flux) variance += (v - mean) ** 2;
  const std = Math.sqrt(variance / frames);
  const threshold = mean + std * (2.6 - 2 * sens) + 1.5;

  const peaks: { frame: number; strength: number }[] = [];
  for (let f = 1; f < frames - 1; f++) {
    const v = flux[f]!;
    if (v > threshold && v >= flux[f - 1]! && v >= flux[f + 1]!) peaks.push({ frame: f, strength: v });
  }
  // najsilniejsze najpierw, z zachowaniem minimalnego odstępu
  peaks.sort((a, b) => b.strength - a.strength);
  const gapFrames = (minGap * sampleRate) / hop;
  const chosen: number[] = [];
  for (const p of peaks) {
    if (chosen.length >= maxSlices - 1) break;
    if (p.frame * hop < (minGap * sampleRate) / 2) continue; // tuż przy początku: to samo co 0
    if (chosen.every((c) => Math.abs(c - p.frame) >= gapFrames)) chosen.push(p.frame);
  }
  const positions = chosen.map((f) => (f * hop + win / 2) / data.length).filter((x) => x > 0 && x < 1);
  return [0, ...positions.sort((a, b) => a - b)];
}

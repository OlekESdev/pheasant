import type { VoiceClip } from '../../voice/types';

// Geometria fali w Voice Studio: przeliczenia czas ↔ piksele i trafianie w klip, krawędź lub uchwyt fade.

export interface View {
  /** Piksele na sekundę. */
  zoom: number;
  /** Lewa krawędź widoku w sekundach. */
  scroll: number;
}

export const RULER = 18;
export const EDGE = 6;
export const FADE_ZONE = 14;
export const MIN_ZOOM = 4;
export const MAX_ZOOM = 2000;

export const timeToX = (t: number, v: View) => (t - v.scroll) * v.zoom;
export const xToTime = (x: number, v: View) => v.scroll + x / v.zoom;

export type Hit =
  | { kind: 'trimStart' | 'trimEnd' | 'fadeIn' | 'fadeOut' | 'body'; clip: VoiceClip }
  | { kind: 'empty' };

/** Co jest pod kursorem myszy (ostatni klip na wierzchu). */
export function hitTest(clips: readonly VoiceClip[], x: number, y: number, v: View): Hit {
  if (y < RULER) return { kind: 'empty' };
  for (let i = clips.length - 1; i >= 0; i--) {
    const c = clips[i]!;
    const x0 = timeToX(c.start, v);
    const x1 = timeToX(c.start + c.duration, v);
    if (x < x0 - EDGE || x > x1 + EDGE) continue;
    if (y < RULER + FADE_ZONE) {
      const fi = timeToX(c.start + c.fadeIn, v);
      const fo = timeToX(c.start + c.duration - c.fadeOut, v);
      if (Math.abs(x - fi) <= EDGE + 2) return { kind: 'fadeIn', clip: c };
      if (Math.abs(x - fo) <= EDGE + 2) return { kind: 'fadeOut', clip: c };
    }
    if (Math.abs(x - x0) <= EDGE) return { kind: 'trimStart', clip: c };
    if (Math.abs(x - x1) <= EDGE) return { kind: 'trimEnd', clip: c };
    if (x >= x0 && x <= x1) return { kind: 'body', clip: c };
  }
  return { kind: 'empty' };
}

/** Powiększenie wokół punktu pod myszą (punkt zostaje w miejscu). */
export function zoomAt(v: View, x: number, factor: number): View {
  const t = xToTime(x, v);
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * factor));
  return { zoom, scroll: Math.max(0, t - x / zoom) };
}

/** Szczyty fali w blokach (min/max), żeby rysowanie długich nagrań było szybkie. */
export interface Peaks {
  block: number;
  min: Float32Array;
  max: Float32Array;
}

export function computePeaks(x: Float32Array, block = 256): Peaks {
  const n = Math.ceil(x.length / block);
  const min = new Float32Array(n);
  const max = new Float32Array(n);
  for (let b = 0; b < n; b++) {
    let lo = 0;
    let hi = 0;
    const end = Math.min(x.length, (b + 1) * block);
    for (let i = b * block; i < end; i++) {
      const s = x[i]!;
      if (s < lo) lo = s;
      if (s > hi) hi = s;
    }
    min[b] = lo;
    max[b] = hi;
  }
  return { block, min, max };
}

/** Min/max fragmentu nagrania [from, to) w próbkach. */
export function rangePeak(x: Float32Array, p: Peaks, from: number, to: number): [number, number] {
  let lo = 0;
  let hi = 0;
  const a = Math.max(0, Math.floor(from));
  const b = Math.min(x.length, Math.ceil(to));
  if (b - a > p.block * 2) {
    for (let k = Math.floor(a / p.block); k < Math.ceil(b / p.block); k++) {
      if (p.min[k]! < lo) lo = p.min[k]!;
      if (p.max[k]! > hi) hi = p.max[k]!;
    }
  } else {
    for (let i = a; i < b; i++) {
      const s = x[i]!;
      if (s < lo) lo = s;
      if (s > hi) hi = s;
    }
  }
  return [lo, hi];
}

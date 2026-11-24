import type { AutoPoint, Clip } from '../../project/types';

// Geometria playlisty: kroki ↔ piksele, wiersze ścieżek i linii automatyzacji.

export const RULER_H = 22;
export const TRACK_H = 34;
export const LANE_H = 64;
export const EDGE_PX = 7;
export const POINT_R = 5;

export interface PlView {
  /** Pierwszy widoczny krok (lewa krawędź). */
  x0: number;
  pxPerStep: number;
  /** Przewinięcie w pionie (px). */
  top: number;
}

export const stepToX = (v: PlView, step: number) => (step - v.x0) * v.pxPerStep;
export const xToStep = (v: PlView, x: number) => v.x0 + x / v.pxPerStep;

export type Row = { kind: 'track'; index: number; y0: number } | { kind: 'lane'; index: number; y0: number };

/** Wiersz pod kursorem (y w płótnie). Ścieżki są na górze, linie automatyzacji pod nimi. */
export function rowAt(v: PlView, y: number, tracks: number, lanes: number): Row | null {
  if (y < RULER_H) return null;
  const yy = y - RULER_H + v.top;
  if (yy < tracks * TRACK_H) {
    const index = Math.floor(yy / TRACK_H);
    return { kind: 'track', index, y0: RULER_H + index * TRACK_H - v.top };
  }
  const ly = yy - tracks * TRACK_H;
  const index = Math.floor(ly / LANE_H);
  if (index >= lanes) return null;
  return { kind: 'lane', index, y0: RULER_H + tracks * TRACK_H + index * LANE_H - v.top };
}

export function contentHeight(tracks: number, lanes: number): number {
  return tracks * TRACK_H + lanes * LANE_H;
}

export function snapStep(step: number, snap: number): number {
  return Math.max(0, Math.floor(step / snap) * snap);
}

export function hitClip(v: PlView, clips: readonly Clip[], track: number, x: number): { clip: Clip; part: 'body' | 'end' } | null {
  const step = xToStep(v, x);
  for (let i = clips.length - 1; i >= 0; i--) {
    const c = clips[i]!;
    if (c.track !== track || step < c.start || step >= c.start + c.length) continue;
    const endX = stepToX(v, c.start + c.length);
    const w = c.length * v.pxPerStep;
    return { clip: c, part: endX - x <= Math.min(EDGE_PX, w / 3) ? 'end' : 'body' };
  }
  return null;
}

/** Wartość 0…1 z pozycji w linii automatyzacji (góra = 1). */
export function laneValue(yInLane: number): number {
  const pad = 6;
  return Math.max(0, Math.min(1, 1 - (yInLane - pad) / (LANE_H - 2 * pad)));
}

export function laneY(value: number): number {
  const pad = 6;
  return pad + (1 - value) * (LANE_H - 2 * pad);
}

export function hitPoint(v: PlView, points: readonly AutoPoint[], x: number, yInLane: number): number {
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i]!;
    if (Math.abs(stepToX(v, p.step) - x) <= POINT_R + 2 && Math.abs(laneY(p.value) - yInLane) <= POINT_R + 2) return i;
  }
  return -1;
}

/** Czy nowy klip nachodzi na inny na tej samej ścieżce. */
export function overlaps(clips: readonly Clip[], c: Pick<Clip, 'track' | 'start' | 'length'>, ignore: ReadonlySet<string> = new Set()): boolean {
  return clips.some((o) => !ignore.has(o.id) && o.track === c.track && c.start < o.start + o.length && o.start < c.start + c.length);
}

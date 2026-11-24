import type { Note } from '../../project/types';

// Czysta geometria piano rolla (przeliczanie pikseli na ticki i wysokości), testowana osobno.

export interface Viewport {
  /** Tick przy lewej krawędzi siatki. */
  x0: number;
  pxPerTick: number;
  /** Najwyższa widoczna wysokość (górny wiersz). */
  topPitch: number;
  rowH: number;
  keysW: number;
  rulerH: number;
}

export const tickToX = (v: Viewport, t: number) => v.keysW + (t - v.x0) * v.pxPerTick;
export const xToTick = (v: Viewport, x: number) => v.x0 + (x - v.keysW) / v.pxPerTick;
export const pitchToY = (v: Viewport, p: number) => v.rulerH + (v.topPitch - p) * v.rowH;
export const yToPitch = (v: Viewport, y: number) => v.topPitch - Math.floor((y - v.rulerH) / v.rowH);

export type NoteHit = { note: Note; part: 'body' | 'end' } | null;

/** Która nuta jest pod kursorem; „end” = uchwyt do zmiany długości przy prawej krawędzi. */
export function hitNote(v: Viewport, notes: readonly Note[], x: number, y: number): NoteHit {
  const pitch = yToPitch(v, y);
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i]!;
    if (n.pitch !== pitch) continue;
    const x1 = tickToX(v, n.start);
    const x2 = tickToX(v, n.start + n.length);
    if (x >= x1 && x <= x2 + 1) {
      const handle = Math.min(8, Math.max(3, (x2 - x1) / 3));
      return { note: n, part: x >= x2 - handle ? 'end' : 'body' };
    }
  }
  return null;
}

/** Nuty, które przecinają prostokąt zaznaczenia (w tickach i wysokościach). */
export function notesInRect(notes: readonly Note[], t1: number, t2: number, p1: number, p2: number): Note[] {
  const [ta, tb] = [Math.min(t1, t2), Math.max(t1, t2)];
  const [pa, pb] = [Math.min(p1, p2), Math.max(p1, p2)];
  return notes.filter((n) => n.pitch >= pa && n.pitch <= pb && n.start < tb && n.start + n.length > ta);
}

const BLACK = new Set([1, 3, 6, 8, 10]);
export const isBlackKey = (pitch: number) => BLACK.has(((pitch % 12) + 12) % 12);

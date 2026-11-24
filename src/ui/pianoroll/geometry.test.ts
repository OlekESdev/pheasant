import { describe, expect, it } from 'vitest';
import { hitNote, isBlackKey, notesInRect, pitchToY, tickToX, xToTick, yToPitch, type Viewport } from './geometry';

const v: Viewport = { x0: 0, pxPerTick: 2, topPitch: 72, rowH: 10, keysW: 50, rulerH: 20 };
const notes = [
  { id: 'a', pitch: 60, start: 0, length: 24, velocity: 100 },
  { id: 'b', pitch: 64, start: 48, length: 12, velocity: 100 },
];

describe('geometria piano rolla', () => {
  it('przelicza w obie strony', () => {
    expect(tickToX(v, 0)).toBe(50);
    expect(xToTick(v, tickToX(v, 37))).toBe(37);
    expect(pitchToY(v, 72)).toBe(20);
    expect(yToPitch(v, pitchToY(v, 60) + 5)).toBe(60);
  });
  it('trafia w nutę i w uchwyt końca', () => {
    const y = pitchToY(v, 60) + 5;
    expect(hitNote(v, notes, tickToX(v, 5), y)?.part).toBe('body');
    expect(hitNote(v, notes, tickToX(v, 23), y)?.part).toBe('end');
    expect(hitNote(v, notes, tickToX(v, 30), y)).toBeNull();
    expect(hitNote(v, notes, tickToX(v, 5), pitchToY(v, 61) + 5)).toBeNull();
  });
  it('zaznaczenie prostokątem', () => {
    expect(notesInRect(notes, 0, 60, 59, 65).map((n) => n.id)).toEqual(['a', 'b']);
    expect(notesInRect(notes, 30, 40, 50, 70)).toEqual([]);
  });
  it('czarne klawisze', () => {
    expect([60, 61, 62, 63, 64, 66].map(isBlackKey)).toEqual([false, true, false, true, false, true]);
  });
});

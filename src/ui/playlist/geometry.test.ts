import { describe, expect, it } from 'vitest';
import { hitClip, hitPoint, laneValue, laneY, overlaps, rowAt, RULER_H, snapStep, stepToX, TRACK_H, LANE_H, xToStep } from './geometry';

const v = { x0: 0, pxPerStep: 10, top: 0 };
const clips = [
  { id: 'a', patternId: 'p', track: 0, start: 0, length: 16 },
  { id: 'b', patternId: 'p', track: 1, start: 16, length: 16 },
];

describe('geometria playlisty', () => {
  it('przelicza kroki i piksele', () => {
    expect(stepToX(v, 16)).toBe(160);
    expect(xToStep({ ...v, x0: 8 }, 80)).toBe(16);
  });
  it('rozpoznaje wiersze', () => {
    expect(rowAt(v, 5, 4, 1)).toBeNull();
    expect(rowAt(v, RULER_H + 1, 4, 1)).toMatchObject({ kind: 'track', index: 0 });
    expect(rowAt(v, RULER_H + TRACK_H * 4 + 2, 4, 1)).toMatchObject({ kind: 'lane', index: 0 });
    expect(rowAt(v, RULER_H + TRACK_H * 4 + LANE_H + 2, 4, 1)).toBeNull();
    expect(rowAt({ ...v, top: TRACK_H }, RULER_H + 1, 4, 0)).toMatchObject({ kind: 'track', index: 1 });
  });
  it('trafia w klip i jego koniec', () => {
    expect(hitClip(v, clips, 0, 50)).toMatchObject({ part: 'body', clip: { id: 'a' } });
    expect(hitClip(v, clips, 0, 157)).toMatchObject({ part: 'end' });
    expect(hitClip(v, clips, 0, 170)).toBeNull();
    expect(hitClip(v, clips, 1, 170)).toMatchObject({ clip: { id: 'b' } });
  });
  it('przyciąga do siatki', () => {
    expect(snapStep(23, 16)).toBe(16);
    expect(snapStep(-3, 4)).toBe(0);
  });
  it('wartości linii automatyzacji', () => {
    expect(laneValue(laneY(0.25))).toBeCloseTo(0.25);
    expect(laneValue(-10)).toBe(1);
    expect(hitPoint(v, [{ step: 4, value: 0.5 }], 40, laneY(0.5))).toBe(0);
    expect(hitPoint(v, [{ step: 4, value: 0.5 }], 90, laneY(0.5))).toBe(-1);
  });
  it('wykrywa nachodzenie klipów', () => {
    expect(overlaps(clips, { track: 0, start: 8, length: 4 })).toBe(true);
    expect(overlaps(clips, { track: 0, start: 16, length: 4 })).toBe(false);
    expect(overlaps(clips, { track: 0, start: 8, length: 4 }, new Set(['a']))).toBe(false);
  });
});

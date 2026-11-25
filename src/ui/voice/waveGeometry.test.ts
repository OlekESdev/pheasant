import { describe, expect, it } from 'vitest';
import type { VoiceClip } from '../../voice/types';
import { computePeaks, hitTest, rangePeak, RULER, timeToX, xToTime, zoomAt } from './waveGeometry';

const clip: VoiceClip = { id: 'a', takeId: 't', offset: 0, duration: 2, start: 1, fadeIn: 0.25, fadeOut: 0.5, gain: 0 };
const v = { zoom: 100, scroll: 0 };

describe('fala Voice Studio', () => {
  it('czas ↔ piksele i powiększanie wokół myszy', () => {
    expect(timeToX(1.5, v)).toBe(150);
    expect(xToTime(150, v)).toBe(1.5);
    const z = zoomAt(v, 150, 2);
    expect(xToTime(150, z)).toBeCloseTo(1.5);
    expect(z.zoom).toBe(200);
  });
  it('trafianie: krawędzie, uchwyty fade, środek, puste', () => {
    const y = RULER + 40;
    expect(hitTest([clip], 101, y, v).kind).toBe('trimStart');
    expect(hitTest([clip], 299, y, v).kind).toBe('trimEnd');
    expect(hitTest([clip], 200, y, v).kind).toBe('body');
    expect(hitTest([clip], 125, RULER + 4, v).kind).toBe('fadeIn');
    expect(hitTest([clip], 250, RULER + 4, v).kind).toBe('fadeOut');
    expect(hitTest([clip], 50, y, v).kind).toBe('empty');
    expect(hitTest([clip], 200, 5, v).kind).toBe('empty');
  });
  it('szczyty z bloków zgadzają się z dokładnymi', () => {
    const x = Float32Array.from({ length: 10000 }, (_, i) => Math.sin(i * 0.01) * (i / 10000));
    const p = computePeaks(x, 64);
    const [lo, hi] = rangePeak(x, p, 2000, 9000);
    let elo = 0;
    let ehi = 0;
    for (let i = 2000; i < 9000; i++) {
      elo = Math.min(elo, x[i]!);
      ehi = Math.max(ehi, x[i]!);
    }
    expect(hi).toBeCloseTo(ehi, 2);
    expect(lo).toBeCloseTo(elo, 2);
  });
});

import { describe, expect, it } from 'vitest';
import { dbToFader, faderToDb, meterPos } from './faderMath';

describe('fader i miernik', () => {
  it('0 dB jest w okolicy 70% wysokości, góra = +6 dB', () => {
    expect(faderToDb(Math.SQRT1_2)).toBeCloseTo(0, 6);
    expect(faderToDb(1)).toBeCloseTo(6.02, 1);
    expect(faderToDb(0)).toBe(-60);
  });
  it('przeliczenie w obie strony', () => {
    for (const db of [-40, -12, -6, 0, 3]) expect(faderToDb(dbToFader(db))).toBeCloseTo(db, 6);
    expect(dbToFader(-80)).toBe(0);
  });
  it('skala miernika', () => {
    expect(meterPos(0)).toBe(0);
    expect(meterPos(1)).toBeCloseTo(48 / 54, 6);
    expect(meterPos(10)).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import { pl } from './pl';

describe('teksty po polsku', () => {
  it('każdy panel ma tytuł, opis i numer etapu', () => {
    for (const panel of Object.values(pl.panels)) {
      expect(panel.title.length).toBeGreaterThan(0);
      expect(panel.body.length).toBeGreaterThan(10);
      expect(panel.stage).toBeGreaterThanOrEqual(2);
    }
  });

  it('formatuje numer etapu', () => {
    expect(pl.placeholder.comingInStage(3)).toBe('Pojawi się w etapie 3');
  });
});

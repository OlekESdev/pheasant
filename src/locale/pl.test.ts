import { describe, expect, it } from 'vitest';
import { GENERATORS } from '../instruments/registry';
import { CATEGORIES } from '../library/presets';
import { noteName, pl } from './pl';

describe('teksty po polsku', () => {
  it('każdy panel ma tytuł, opis i numer etapu', () => {
    for (const panel of Object.values(pl.panels)) {
      expect(panel.title.length).toBeGreaterThan(0);
      expect(panel.body.length).toBeGreaterThan(10);
      expect(panel.stage).toBeGreaterThanOrEqual(2);
    }
  });

  it('każde pokrętło, rodzaj i kategoria ma polską nazwę', () => {
    for (const g of Object.values(GENERATORS)) {
      expect(pl.kinds[g.kind]).toBeTruthy();
      for (const p of g.params) expect(pl.params[p.id], p.id).toBeTruthy();
    }
    for (const c of CATEGORIES) expect(pl.categories[c]).toBeTruthy();
  });

  it('formatuje etapy i nuty', () => {
    expect(pl.placeholder.comingInStage(3)).toBe('Pojawi się w etapie 3');
    expect(noteName(29)).toBe('F1');
    expect(noteName(60)).toBe('C4');
    expect(pl.sequencer.bars(4)).toBe('4 takty');
  });
});

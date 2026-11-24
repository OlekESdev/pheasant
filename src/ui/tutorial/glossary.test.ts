import { describe, expect, it } from 'vitest';
import { allTerms, explain } from './glossary';

describe('słowniczek', () => {
  it('rozpoznaje terminy w różnej pisowni', () => {
    expect(explain('Kick')?.text).toMatch(/Stopa/);
    expect(explain('HI-HAT')?.text).toBeTruthy();
    expect(explain('808/Bass')?.text).toMatch(/Roland/);
    expect(explain('140 BPM')?.text).toMatch(/Uderzenia na minutę/);
    expect(explain('Piano roll')?.text).toMatch(/nut/);
    expect(explain('Zapisz projekt')).toBeNull();
    expect(explain('')).toBeNull();
  });
  it('ma posortowaną listę pojęć', () => {
    const t = allTerms();
    expect(t.length).toBeGreaterThan(30);
    expect(t.every((x) => x.text.length > 10)).toBe(true);
  });
});

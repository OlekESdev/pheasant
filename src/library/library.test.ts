import { describe, expect, it } from 'vitest';
import { getGenerator } from '../instruments/registry';
import { CHARACTERS, GENRES } from './factory';
import { ARCHETYPES, CATEGORIES, PRESETS, searchPresets } from './presets';

describe('biblioteka fabryczna', () => {
  it('ma około 400 dźwięków we wszystkich kategoriach, bez powtórek', () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(380);
    expect(PRESETS.length).toBeLessThanOrEqual(450);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
    for (const c of CATEGORIES) expect(PRESETS.filter((p) => p.category === c).length, c).toBeGreaterThanOrEqual(10);
    // archetypy zachowują identyfikatory (projekty i lekcja z nich korzystają)
    for (const a of ARCHETYPES) expect(PRESETS.find((p) => p.id === a.id)?.params).toEqual(a.params);
  });

  it('każdy dźwięk ma gatunek i charakter, a parametry mieszczą się w zakresach', () => {
    for (const p of PRESETS) {
      expect(p.tags.some((t) => (GENRES as readonly string[]).includes(t)), `${p.name} bez gatunku`).toBe(true);
      if (p.category === 'loop') continue;
      const specs = getGenerator(p.kind).params;
      for (const [id, v] of Object.entries(p.params)) {
        const s = specs.find((x) => x.id === id);
        expect(s, `${p.name}: ${id}`).toBeTruthy();
        expect(v).toBeGreaterThanOrEqual(s!.min - 1e-9);
        expect(v).toBeLessThanOrEqual(s!.max + 1e-9);
      }
    }
    const withCharacter = PRESETS.filter((p) => p.tags.some((t) => (CHARACTERS as readonly string[]).includes(t)));
    expect(withCharacter.length / PRESETS.length).toBeGreaterThan(0.9);
  });

  it('wyszukuje po tagu, po polsku i filtrami w mniej niż sekundę', () => {
    const t = performance.now();
    for (let i = 0; i < 50; i++) {
      searchPresets('dark', 'all');
      searchPresets('ciemny 808', 'all');
      searchPresets('', 'kick', { genre: 'trap', character: 'hard' });
    }
    expect((performance.now() - t) / 150).toBeLessThan(20);
    expect(searchPresets('ciemny', '808').length).toBeGreaterThan(3);
    expect(searchPresets('stopa', 'all').every((p) => p.category === 'kick')).toBe(true);
    expect(searchPresets('pętla chór', 'all').length).toBeGreaterThanOrEqual(3);
    const f = searchPresets('', 'all', { genre: 'lo-fi', character: 'dusty' });
    expect(f.length).toBeGreaterThan(5);
    expect(f.every((p) => p.tags.includes('lo-fi') && p.tags.includes('dusty'))).toBe(true);
  });
});

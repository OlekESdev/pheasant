import { describe, expect, it } from 'vitest';
import { applyAdjust, colorParts, defaultAdjust, getToken, setAccent, shade, withHex } from './adjust';
import { flattenTheme } from './tokens';
import type { ThemeFile } from './types';
import { safeThemeId, safeValue, validateTheme } from './validate';
import flat from './themes/flat.json';
import glass from './themes/glass.json';
import graphite from './themes/graphite.json';

const factories = [graphite, flat, glass] as ThemeFile[];

describe('motywy fabryczne', () => {
  it('wszystkie trzy mają te same tokeny i dają się rozwinąć', () => {
    const keys = (t: ThemeFile) => [...flattenTheme(t).resolved.keys()].sort();
    const ref = keys(factories[0]!);
    for (const t of factories) {
      expect(keys(t)).toEqual(ref);
      expect(validateTheme(t, factories)).not.toBeNull();
    }
  });
  it('Glass ma rozmycie, Graphite nie', () => {
    expect(defaultAdjust(factories[2]!).blurOn).toBe(true);
    expect(defaultAdjust(factories[0]!).blurOn).toBe(false);
  });
});

describe('suwaki edytora', () => {
  const g = factories[0]!;
  it('gęstość skaluje odstępy i wysokości, tekst skaluje czcionki', () => {
    const t = applyAdjust(g, g, { ...defaultAdjust(g), density: 1.25, text: 1.2 });
    expect(getToken(t, 'primitive', 'space.4')).toBe('20px');
    expect(getToken(t, 'component', 'button.height')).toBe('35px');
    expect(getToken(t, 'primitive', 'font.size.md')).toBe('15.5px');
    expect(t.adjust?.density).toBe(1.25);
    expect(t.base).toBe('graphite');
  });
  it('zaokrąglenia 0 dają ostre narożniki, „full” zostaje', () => {
    const t = applyAdjust(g, g, { ...defaultAdjust(g), radius: 0 });
    expect(getToken(t, 'primitive', 'radius.md')).toBe('0px');
    expect(getToken(t, 'primitive', 'radius.full')).toBe('999px');
  });
  it('rozmycie i ograniczenie animacji', () => {
    const t = applyAdjust(g, g, { ...defaultAdjust(g), blurOn: true, blur: 30, reduceMotion: true });
    expect(flattenTheme(t).resolved.get('semantic.blur')).toBe('30px');
    expect(getToken(t, 'semantic', 'motion.scale')).toBe('0');
  });
  it('powrót do 1 przywraca wartości fabryczne', () => {
    const a = applyAdjust(g, g, { ...defaultAdjust(g), density: 0.8 });
    const b = applyAdjust(a, g, defaultAdjust(g));
    expect(getToken(b, 'component', 'step.size')).toBe(getToken(g, 'component', 'step.size'));
  });
});

describe('kolory', () => {
  it('rozpoznaje formaty i zachowuje przezroczystość', () => {
    expect(colorParts('#ABC')).toEqual({ hex: '#aabbcc', alpha: 1 });
    expect(colorParts('rgba(255, 0, 16, 0.5)')).toEqual({ hex: '#ff0010', alpha: 0.5 });
    expect(colorParts('radial-gradient(red, blue)')).toBeNull();
    expect(withHex('rgba(1,2,3,0.25)', '#ff0000')).toBe('rgba(255, 0, 0, 0.25)');
    expect(withHex('#123456', '#ff0000')).toBe('#ff0000');
    expect(shade('#808080', 1)).toBe('#ffffff');
    expect(shade('#808080', -1)).toBe('#000000');
  });
  it('akcent ustawia też warianty', () => {
    const t = setAccent(factories[0]!, '#00ff00');
    expect(getToken(t, 'primitive', 'color.accent.500')).toBe('#00ff00');
    expect(getToken(t, 'primitive', 'color.accent.alpha')).toBe('rgba(0, 255, 0, 0.16)');
  });
});

describe('motyw z pliku', () => {
  it('odrzuca wartości, które mogłyby wstrzyknąć CSS', () => {
    expect(safeValue('#fff')).toBe(true);
    expect(safeValue('red; } body { display: none')).toBe(false);
    expect(safeValue('url(http://x)')).toBe(false);
    const t = validateTheme({ id: 'x', base: 'graphite', primitive: { color: { red: 'red;}' } } }, factories)!;
    expect(getToken(t, 'primitive', 'color.red')).toBe(getToken(factories[0]!, 'primitive', 'color.red'));
  });
  it('uzupełnia brakujące tokeny z motywu bazowego i zachowuje zmiany', () => {
    const t = validateTheme({ id: 'Mój Motyw!', name: 'Mój', base: 'flat', semantic: { accent: { base: '#123456' } } }, factories)!;
    expect(t.id).toBe('moj-motyw');
    expect(getToken(t, 'semantic', 'accent.base')).toBe('#123456');
    expect(getToken(t, 'primitive', 'radius.sm')).toBe(getToken(factories[1]!, 'primitive', 'radius.sm'));
  });
  it('odrzuca pętle odwołań i śmieci', () => {
    expect(validateTheme('x', factories)).toBeNull();
    expect(validateTheme({ semantic: { blur: '{semantic.blur}' } }, factories)).toBeNull();
    expect(safeThemeId('Łódź Ćma', 'f')).toBe('lodz-cma');
  });
});

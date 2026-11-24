import { describe, expect, it } from 'vitest';
import graphite from './themes/graphite.json';
import { cssVarName, flattenTheme, themeToCss } from './tokens';
import type { ThemeFile } from './types';

const base = (): ThemeFile => ({
  id: 't',
  name: 'Test',
  colorScheme: 'dark',
  primitive: { color: { red: '#f00' } },
  semantic: { danger: '{primitive.color.red}' },
  component: { button: { bg: '{semantic.danger}' } },
});

describe('tokeny motywu', () => {
  it('tworzy nazwy zmiennych CSS w trzech warstwach', () => {
    expect(cssVarName('primitive', 'color.gray.900')).toBe('--p-color-gray-900');
    expect(cssVarName('semantic', 'bg.panel')).toBe('--s-bg-panel');
    expect(cssVarName('component', 'tab.height')).toBe('--c-tab-height');
  });

  it('zachowuje odwołania jako var() i rozwija je dla canvas', () => {
    const { cssVars, resolved } = flattenTheme(base());
    expect(cssVars.get('--c-button-bg')).toBe('var(--s-danger)');
    expect(cssVars.get('--s-danger')).toBe('var(--p-color-red)');
    expect(resolved.get('component.button.bg')).toBe('#f00');
  });

  it('zgłasza odwołanie do nieistniejącego tokenu', () => {
    const t = base();
    t.semantic = { danger: '{primitive.color.blue}' };
    expect(() => flattenTheme(t)).toThrow(/nieistniejącego/);
  });

  it('zgłasza pętlę odwołań', () => {
    const t = base();
    t.semantic = { a: '{semantic.b}', b: '{semantic.a}' };
    expect(() => flattenTheme(t)).toThrow();
  });

  it('motyw Graphite jest poprawny w całości', () => {
    const theme = graphite as ThemeFile;
    const { resolved } = flattenTheme(theme);
    expect(resolved.get('semantic.accent.base')).toBe('#ff7a2f');
    expect(themeToCss(theme)).toContain('--c-panel-bg: var(--s-bg-panel);');
  });
});

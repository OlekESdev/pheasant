import { LAYER_PREFIX, type ThemeFile, type TokenGroup, type TokenLayer } from './types';

const LAYERS: readonly TokenLayer[] = ['primitive', 'semantic', 'component'];
const REF = /\{(primitive|semantic|component)\.([a-z0-9.-]+)\}/gi;

/** Spłaszcza grupę tokenów do mapy „a.b.c” → wartość. */
export function flattenGroup(group: TokenGroup, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(group)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else for (const [k, v] of flattenGroup(value, path)) out.set(k, v);
  }
  return out;
}

/** Nazwa zmiennej CSS dla tokenu, np. primitive + color.gray.900 → --p-color-gray-900. */
export function cssVarName(layer: TokenLayer, path: string): string {
  return `--${LAYER_PREFIX[layer]}-${path.replace(/\./g, '-')}`;
}

export interface FlatTheme {
  /** Zmienne CSS z zachowanymi odwołaniami var(...), żeby zmiana w warstwie niższej działała na żywo. */
  cssVars: Map<string, string>;
  /** Wartości w pełni rozwinięte, np. dla widoków rysowanych na canvas. */
  resolved: Map<string, string>;
}

/** Zamienia motyw na zmienne CSS i sprawdza, czy wszystkie odwołania istnieją i nie tworzą pętli. */
export function flattenTheme(theme: ThemeFile): FlatTheme {
  const raw = new Map<string, string>(); // klucz: "layer.path"
  for (const layer of LAYERS) {
    for (const [path, value] of flattenGroup(theme[layer])) raw.set(`${layer}.${path}`, value);
  }

  const cssVars = new Map<string, string>();
  for (const [key, value] of raw) {
    const [layer, ...rest] = key.split('.') as [TokenLayer, ...string[]];
    const path = rest.join('.');
    const css = value.replace(REF, (_m, refLayer: string, refPath: string) => {
      const refKey = `${refLayer}.${refPath}`;
      if (!raw.has(refKey)) throw new Error(`Motyw „${theme.id}”: token ${key} odwołuje się do nieistniejącego ${refKey}`);
      return `var(${cssVarName(refLayer as TokenLayer, refPath)})`;
    });
    cssVars.set(cssVarName(layer, path), css);
  }

  const resolved = new Map<string, string>();
  const resolve = (key: string, stack: string[]): string => {
    const cached = resolved.get(key);
    if (cached !== undefined) return cached;
    if (stack.includes(key)) throw new Error(`Motyw „${theme.id}”: pętla odwołań ${[...stack, key].join(' → ')}`);
    const value = raw.get(key);
    if (value === undefined) throw new Error(`Motyw „${theme.id}”: brak tokenu ${key}`);
    const out = value.replace(REF, (_m, l: string, p: string) => resolve(`${l}.${p}`, [...stack, key]));
    resolved.set(key, out);
    return out;
  };
  for (const key of raw.keys()) resolve(key, []);

  return { cssVars, resolved };
}

/** Tekst CSS z deklaracjami zmiennych dla :root. */
export function themeToCss(theme: ThemeFile): string {
  const { cssVars } = flattenTheme(theme);
  const lines = [...cssVars].map(([name, value]) => `  ${name}: ${value};`);
  return `:root {\n  color-scheme: ${theme.colorScheme};\n${lines.join('\n')}\n}\n`;
}

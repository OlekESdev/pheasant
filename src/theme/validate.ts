import { cleanAdjust } from './adjust';
import { flattenTheme } from './tokens';
import type { ThemeFile, TokenGroup } from './types';

// Sprawdzanie motywów z plików (także edytowanych ręcznie). Brakujące tokeny są uzupełniane z motywu bazowego,
// a wartości, które mogłyby „wyjść” poza deklarację CSS, są odrzucane.

const MAX_VALUE = 400;

/** Czy wartość tokenu jest bezpieczna do wstawienia jako wartość zmiennej CSS. */
export function safeValue(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > MAX_VALUE) return false;
  // odwołania {warstwa.ścieżka} są dozwolone, każdy inny nawias klamrowy nie
  const bare = v.replace(/\{(primitive|semantic|component)\.[a-z0-9.-]+\}/gi, '');
  if (/[;{}<>\\]/.test(bare)) return false;
  if (/url\s*\(|expression\s*\(|@import|javascript:/i.test(v)) return false;
  return true;
}

function mergeGroup(base: TokenGroup, over: unknown, depth = 0): TokenGroup {
  const out: TokenGroup = structuredClone(base);
  if (typeof over !== 'object' || over === null || Array.isArray(over) || depth > 6) return out;
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    if (!/^[a-z0-9-]{1,40}$/i.test(k)) continue;
    const cur = out[k];
    if (typeof v === 'string') {
      if (safeValue(v) && typeof cur !== 'object') out[k] = v;
    } else if (typeof v === 'object' && v !== null) {
      out[k] = mergeGroup(typeof cur === 'object' ? cur : {}, v, depth + 1);
    }
  }
  return out;
}

export function safeThemeId(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const id = v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return id || fallback;
}

/**
 * Motyw z pliku → poprawny ThemeFile albo null. `factories` to motywy fabryczne;
 * pole `base` wskazuje, który z nich uzupełnia brakujące tokeny.
 */
export function validateTheme(raw: unknown, factories: readonly ThemeFile[]): ThemeFile | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const baseId = typeof r['base'] === 'string' ? r['base'] : typeof r['id'] === 'string' ? r['id'] : '';
  const factory = factories.find((f) => f.id === baseId) ?? factories[0];
  if (!factory) return null;
  const theme: ThemeFile = {
    id: safeThemeId(r['id'], 'wlasny'),
    name: typeof r['name'] === 'string' && r['name'].trim() ? r['name'].trim().slice(0, 60) : 'Własny motyw',
    colorScheme: r['colorScheme'] === 'light' ? 'light' : 'dark',
    primitive: mergeGroup(factory.primitive, r['primitive']),
    semantic: mergeGroup(factory.semantic, r['semantic']),
    component: mergeGroup(factory.component, r['component']),
    base: factory.id,
    adjust: cleanAdjust(r['adjust'], factory),
  };
  try {
    flattenTheme(theme);
  } catch {
    return null;
  }
  return theme;
}

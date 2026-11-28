import type { AnimLevel, BackdropStyle, FontId, StepShape, ThemeAdjust, ThemeFile, TokenGroup } from './types';

// Suwaki edytora motywu: przeliczają tokeny względem motywu fabrycznego.

export const ADJUST_RANGES = {
  density: [0.8, 1.25],
  radius: [0, 2],
  text: [0.85, 1.3],
  blur: [0, 40],
  speed: [0.5, 2],
  panelAlpha: [0.35, 1],
  glow: [0, 1],
} as const;

export const ANIM_LEVELS: readonly AnimLevel[] = ['off', 'subtle', 'normal', 'lively'];
export const BACKDROPS: readonly BackdropStyle[] = ['theme', 'solid', 'aurora'];
export const STEP_SHAPES: readonly StepShape[] = ['theme', 'square', 'rounded', 'round'];

/** Czcionki wbudowane w Windows (bez pobierania czegokolwiek). */
export const FONTS: Record<FontId, string> = {
  theme: '',
  segoe: "'Segoe UI', system-ui, sans-serif",
  bahnschrift: "Bahnschrift, 'Segoe UI', sans-serif",
  verdana: 'Verdana, Geneva, sans-serif',
  trebuchet: "'Trebuchet MS', 'Segoe UI', sans-serif",
  georgia: "Georgia, 'Times New Roman', serif",
  consolas: "Consolas, 'Cascadia Mono', monospace",
  comic: "'Comic Sans MS', 'Segoe Print', cursive",
};

const STEP_RADIUS: Record<Exclude<StepShape, 'theme'>, string> = { square: '1px', rounded: '6px', round: '999px' };

/** Tokeny komponentów, które rosną i maleją z gęstością. */
export const DENSITY_KEYS = [
  'topbar.height',
  'statusbar.height',
  'tab.height',
  'button.height',
  'input.height',
  'step.size',
  'step.height',
  'step.gap',
  'step.beat-gap',
  'channel.head-width',
  'mixer.strip-width',
  'playlist.head-width',
] as const;

const clamp = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v));
const px = (v: string) => {
  const m = /^(-?\d+(?:\.\d+)?)px$/.exec(v.trim());
  return m ? Number(m[1]) : null;
};
const fmtPx = (n: number) => `${Math.round(n * 2) / 2}px`;

function get(g: TokenGroup, path: string): string | undefined {
  let cur: string | TokenGroup | undefined = g;
  for (const k of path.split('.')) {
    if (typeof cur !== 'object' || cur === null) return undefined;
    cur = cur[k];
  }
  return typeof cur === 'string' ? cur : undefined;
}

function set(g: TokenGroup, path: string, value: string): void {
  const keys = path.split('.');
  let cur: TokenGroup = g;
  for (const k of keys.slice(0, -1)) {
    const next = cur[k];
    if (typeof next !== 'object') cur[k] = {};
    cur = cur[k] as TokenGroup;
  }
  cur[keys[keys.length - 1]!] = value;
}

function scaleGroup(target: TokenGroup, source: TokenGroup | undefined, factor: number, skip: readonly string[] = []): void {
  if (!source) return;
  for (const [k, v] of Object.entries(source)) {
    if (typeof v !== 'string' || skip.includes(k)) continue;
    const n = px(v);
    if (n !== null) target[k] = fmtPx(n * factor);
  }
}

export function getToken(theme: ThemeFile, layer: 'primitive' | 'semantic' | 'component', path: string): string | undefined {
  return get(theme[layer], path);
}

export function setToken(theme: ThemeFile, layer: 'primitive' | 'semantic' | 'component', path: string, value: string): ThemeFile {
  const copy = structuredClone(theme);
  set(copy[layer], path, value);
  return copy;
}

/** Pozycje suwaków odpowiadające motywowi fabrycznemu. */
export function defaultAdjust(factory: ThemeFile): ThemeAdjust {
  return {
    density: 1,
    radius: 1,
    text: 1,
    blur: px(get(factory.primitive, 'blur.md') ?? '18px') ?? 18,
    blurOn: (get(factory.semantic, 'blur') ?? '').includes('blur.md'),
    reduceMotion: false,
    anim: 'normal',
    speed: 1,
    font: 'theme',
    panelAlpha: 1,
    glow: 0.35,
    backdrop: 'theme',
    stepShape: 'theme',
  };
}

export function cleanAdjust(raw: unknown, factory: ThemeFile): ThemeAdjust {
  const d = defaultAdjust(factory);
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const num = (k: keyof typeof ADJUST_RANGES) => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? clamp(r[k] as number, ADJUST_RANGES[k]) : d[k]);
  const pick = <T extends string>(k: string, list: readonly T[], def: T): T => (list.includes(r[k] as T) ? (r[k] as T) : def);
  const reduceMotion = r['reduceMotion'] === true;
  let anim = pick('anim', ANIM_LEVELS, d.anim);
  if (reduceMotion && r['anim'] === undefined) anim = 'off';
  return {
    density: num('density'),
    radius: num('radius'),
    text: num('text'),
    blur: num('blur'),
    blurOn: typeof r['blurOn'] === 'boolean' ? (r['blurOn'] as boolean) : d.blurOn,
    reduceMotion: anim === 'off',
    anim,
    speed: num('speed'),
    font: pick('font', Object.keys(FONTS) as FontId[], d.font),
    panelAlpha: num('panelAlpha'),
    glow: num('glow'),
    backdrop: pick('backdrop', BACKDROPS, d.backdrop),
    stepShape: pick('stepShape', STEP_SHAPES, d.stepShape),
  };
}

/** Wpisuje suwaki w tokeny: odstępy, wysokości, zaokrąglenia, tekst, rozmycie, animacje. */
export function applyAdjust(theme: ThemeFile, factory: ThemeFile, adjust: ThemeAdjust): ThemeFile {
  const t = structuredClone(theme);
  const fp = factory.primitive;
  const space = t.primitive['space'];
  if (typeof space === 'object') scaleGroup(space, fp['space'] as TokenGroup, adjust.density);
  for (const key of DENSITY_KEYS) {
    const v = px(get(factory.component, key) ?? '');
    if (v !== null) set(t.component, key, fmtPx(v * adjust.density));
  }
  const radius = t.primitive['radius'];
  if (typeof radius === 'object') scaleGroup(radius, fp['radius'] as TokenGroup, adjust.radius, ['full']);
  const font = t.primitive['font'];
  const fsize = typeof font === 'object' ? font['size'] : undefined;
  const ffont = fp['font'];
  if (typeof fsize === 'object' && typeof ffont === 'object') scaleGroup(fsize, ffont['size'] as TokenGroup, adjust.text);
  set(t.primitive, 'blur.md', fmtPx(adjust.blur));
  set(t.semantic, 'blur', adjust.blurOn ? '{primitive.blur.md}' : '{primitive.blur.none}');
  const anim = adjust.reduceMotion ? 'off' : adjust.anim;
  set(t.semantic, 'motion.scale', anim === 'off' ? '0' : String(Math.round((1 / adjust.speed) * 100) / 100));
  const ffam = get(factory.primitive, 'font.family.ui');
  if (ffam !== undefined) set(t.primitive, 'font.family.ui', adjust.font === 'theme' ? ffam : FONTS[adjust.font]);
  const fstep = get(factory.component, 'step.radius');
  if (fstep !== undefined) set(t.component, 'step.radius', adjust.stepShape === 'theme' ? fstep : STEP_RADIUS[adjust.stepShape]);
  t.adjust = { ...adjust, anim, reduceMotion: anim === 'off' };
  t.base = factory.id;
  return t;
}

// ---------- Kolory ----------

export interface ColorParts {
  hex: string;
  alpha: number;
}

/** Rozkłada kolor (#rgb, #rrggbb, rgb(), rgba()) na hex i przezroczystość; null dla gradientów itp. */
export function colorParts(v: string): ColorParts | null {
  const s = v.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) {
    const [r, g, b] = m[1]!.split('');
    return { hex: `#${r}${r}${g}${g}${b}${b}`.toLowerCase(), alpha: 1 };
  }
  m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) return { hex: `#${m[1]!.toLowerCase()}`, alpha: 1 };
  m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  if (m) {
    const h = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return { hex: `#${h(m[1]!)}${h(m[2]!)}${h(m[3]!)}`, alpha: m[4] === undefined ? 1 : Math.max(0, Math.min(1, Number(m[4]))) };
  }
  return null;
}

/** Nowy kolor z zachowaniem przezroczystości starego. */
export function withHex(old: string, hex: string): string {
  const parts = colorParts(old);
  if (!parts || parts.alpha >= 1) return hex.toLowerCase();
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Number(parts.alpha.toFixed(3))})`;
}

/** Jaśniejszy / ciemniejszy odcień (dla wariantów koloru akcentu). */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (c: number) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** Ustawia akcent i jego warianty (jaśniejszy, ciemniejszy, półprzezroczysty). */
export function setAccent(theme: ThemeFile, hex: string): ThemeFile {
  let t = setToken(theme, 'primitive', 'color.accent.500', hex);
  t = setToken(t, 'primitive', 'color.accent.400', shade(hex, 0.25));
  t = setToken(t, 'primitive', 'color.accent.600', shade(hex, -0.15));
  const n = parseInt(hex.slice(1), 16);
  return setToken(t, 'primitive', 'color.accent.alpha', `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, 0.16)`);
}

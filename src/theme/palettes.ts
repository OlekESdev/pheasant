import { colorParts, getToken, setAccent, setToken, shade, withHex } from './adjust';
import type { ThemeFile } from './types';
import { t } from '../locale/lang';

// Gotowe zestawy kolorów („palety”) i losowy motyw. Zmieniają tylko kolory — suwaki zostają.

export interface Palette {
  id: string;
  name: string;
  accent: string;
  /** Najciemniejsze tło (pozostałe odcienie tła liczymy z niego). */
  bg: string;
  /** Kolory kanałów 1–8. */
  channels: readonly string[];
  /** Plamy koloru tła szklanego / zorzy. */
  backdrop: readonly [string, string, string, string];
}

export const PALETTES: readonly Palette[] = [
  { id: 'ember', name: t('Żar', 'Ember'), accent: '#ff7a2f', bg: '#08090a', channels: ['#ff7a2f', '#f5c451', '#3ecf8e', '#38c6d9', '#5aa9ff', '#a68bff', '#ff6fb5', '#ff5468'], backdrop: ['#7a3412', '#5a2410', '#2a1408', '#140a06'] },
  { id: 'ocean', name: 'Ocean', accent: '#2ec5ff', bg: '#05090f', channels: ['#2ec5ff', '#3ad6c4', '#5aa9ff', '#7f8cff', '#38e0a0', '#9bd7ff', '#4f7dff', '#1fb5a8'], backdrop: ['#0d4a7a', '#0b6a72', '#102a5c', '#061524'] },
  { id: 'neon', name: 'Neon', accent: '#ff2bd6', bg: '#07040d', channels: ['#ff2bd6', '#00f0ff', '#b6ff00', '#ffe600', '#8a5cff', '#ff6b2b', '#00ff9c', '#ff3b6b'], backdrop: ['#6a0f6e', '#0d3f7a', '#3a0d6a', '#0a0414'] },
  { id: 'forest', name: t('Las', 'Forest'), accent: '#5fd068', bg: '#060a07', channels: ['#5fd068', '#c8d65a', '#3fbf9a', '#8fd3a0', '#e0b75a', '#6fae4f', '#a8e06a', '#d98f4e'], backdrop: ['#24492a', '#3f6230', '#6f7a2a', '#0b140c'] },
  { id: 'sunset', name: t('Zachód słońca', 'Sunset'), accent: '#ff5e62', bg: '#0c0607', channels: ['#ff5e62', '#ff9966', '#ffc371', '#f78fb3', '#c56cf0', '#ff7a5c', '#ffd56b', '#e66767'], backdrop: ['#8a2a3a', '#a8582a', '#4a1a4a', '#160809'] },
  { id: 'sakura', name: 'Sakura', accent: '#ff8fc8', bg: '#0d080b', channels: ['#ff8fc8', '#ffc4e1', '#c99bff', '#ffd1a8', '#9ad0ff', '#ff9fb0', '#e7b6ff', '#ffb3d1'], backdrop: ['#7a3a5c', '#5c3a7a', '#7a4a4a', '#150b11'] },
  { id: 'gold', name: t('Złoto', 'Gold'), accent: '#e8b84a', bg: '#0a0907', channels: ['#e8b84a', '#d6943a', '#f0d68a', '#b8a06a', '#e0c070', '#c98a2a', '#fff0b0', '#a87a3a'], backdrop: ['#6a4f12', '#4a3a14', '#2a2010', '#0e0b06'] },
  { id: 'mono', name: t('Czerń i biel', 'Black & white'), accent: '#e6e6e6', bg: '#080808', channels: ['#f2f2f2', '#d0d0d0', '#b0b0b0', '#909090', '#e0e0e0', '#c0c0c0', '#a0a0a0', '#808080'], backdrop: ['#3a3a3a', '#2a2a2a', '#1a1a1a', '#0a0a0a'] },
  { id: 'ice', name: t('Lód', 'Ice'), accent: '#8fe3ff', bg: '#070a0d', channels: ['#8fe3ff', '#b8f0ff', '#a0c4ff', '#c8b8ff', '#9ff5e0', '#d8f6ff', '#7fb0ff', '#b0fff0'], backdrop: ['#2a5a7a', '#3a4a7a', '#1a3a4a', '#081218'] },
  { id: 'lava', name: t('Lawa', 'Lava'), accent: '#ff3d1f', bg: '#0b0504', channels: ['#ff3d1f', '#ff7a1f', '#ffb21f', '#ff1f4b', '#ff5c8a', '#ffd21f', '#e0401f', '#ff8a5c'], backdrop: ['#8a1a0a', '#7a3a0a', '#3a0a0a', '#120504'] },
];

/** Czy tło motywu jest półprzezroczyste (szkło) — wtedy nie przyciemniamy szarości. */
function glassy(t: ThemeFile): boolean {
  const p = colorParts(getToken(t, 'primitive', 'color.gray.1000') ?? '');
  return !p || p.alpha < 1;
}

function setColor(t: ThemeFile, path: string, hex: string): ThemeFile {
  return setToken(t, 'primitive', path, withHex(getToken(t, 'primitive', path) ?? hex, hex));
}

/** Nakłada paletę na motyw: akcent, tła, kolory kanałów i plamy tła. */
export function applyPalette(theme: ThemeFile, p: Palette): ThemeFile {
  let t = setAccent(theme, p.accent);
  if (!glassy(t)) {
    const steps: [string, number][] = [
      ['1000', 0],
      ['950', 0.025],
      ['900', 0.05],
      ['850', 0.075],
      ['800', 0.1],
      ['700', 0.16],
    ];
    for (const [k, a] of steps) t = setColor(t, `color.gray.${k}`, shade(p.bg, a));
  }
  p.channels.forEach((c, i) => (t = setColor(t, `color.channel.${i + 1}`, c)));
  const names = ['backdrop-1', 'backdrop-2', 'backdrop-3', 'backdrop-base'];
  if ((getToken(t, 'primitive', 'color.backdrop') ?? '').includes('gradient')) {
    p.backdrop.forEach((c, i) => (t = setColor(t, `color.${names[i]}`, c)));
  } else {
    // Motywy bez gradientu: plamy (używane przez „zorzę”) w kolorach palety, baza = tło.
    p.backdrop.slice(0, 3).forEach((c, i) => (t = setColor(t, `color.${names[i]}`, c)));
    t = setColor(t, 'color.backdrop-base', p.bg);
    t = setColor(t, 'color.backdrop', p.bg);
  }
  return t;
}

function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Losowa, ale zawsze czytelna paleta (ciemne tło, jasne kolory). */
export function randomPalette(rand: () => number = Math.random): Palette {
  const h = Math.floor(rand() * 360);
  const spread = 25 + rand() * 30;
  const channels = Array.from({ length: 8 }, (_, i) => hsl((h + i * spread) % 360, 0.75, 0.6));
  return {
    id: 'random',
    name: t('Losowa', 'Random'),
    accent: hsl(h, 0.85, 0.6),
    bg: hsl(h, 0.25, 0.035),
    channels,
    backdrop: [hsl(h, 0.6, 0.28), hsl((h + 60) % 360, 0.55, 0.24), hsl((h + 200) % 360, 0.5, 0.16), hsl(h, 0.3, 0.06)],
  };
}

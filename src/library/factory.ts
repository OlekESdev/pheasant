import { getGenerator } from '../instruments/registry';
import type { Params, ParamSpec } from '../instruments/types';
import type { SoundCategory, SoundPreset } from './presets';

// Biblioteka fabryczna: z ręcznie dobranych „archetypów” powstają warianty o nazwanym charakterze
// (np. „Kick Trap Punch Dark”). Wszystko to synteza własna — bez cudzych nagrań, gotowe do sprzedaży bitów.

/** Zmiana parametru o ułamek zakresu (w skali logarytmicznej dla częstotliwości i czasów). */
type Mod = { name: string; tag: string; delta: Record<string, number> };

const MODS: Record<Exclude<SoundCategory, 'loop'>, Mod[]> = {
  kick: [
    { name: 'Hard', tag: 'hard', delta: { punch: 0.2, drive: 0.3, click: 0.2 } },
    { name: 'Soft', tag: 'soft', delta: { punch: -0.25, click: -0.3, drive: -0.2 } },
    { name: 'Long', tag: 'long', delta: { decay: 0.3 } },
    { name: 'Short', tag: 'short', delta: { decay: -0.25 } },
    { name: 'Deep', tag: 'dark', delta: { tune: -0.25 } },
    { name: 'High', tag: 'bright', delta: { tune: 0.25 } },
    { name: 'Dusty', tag: 'dusty', delta: { drive: 0.25, click: -0.2 } },
    { name: 'Clean', tag: 'clean', delta: { drive: -0.3 } },
  ],
  snare: [
    { name: 'Bright', tag: 'bright', delta: { tone: 0.25, tune: 0.1 } },
    { name: 'Dark', tag: 'dark', delta: { tone: -0.3, tune: -0.15 } },
    { name: 'Snappy', tag: 'tight', delta: { snappy: 0.25 } },
    { name: 'Fat', tag: 'warm', delta: { body: 0.25, decay: 0.1 } },
    { name: 'Short', tag: 'short', delta: { decay: -0.25 } },
    { name: 'Long', tag: 'long', delta: { decay: 0.3 } },
    { name: 'Rim', tag: 'tight', delta: { body: -0.3, tune: 0.3 } },
    { name: 'Dusty', tag: 'dusty', delta: { tone: -0.15, snappy: -0.15 } },
  ],
  clap: [
    { name: 'Bright', tag: 'bright', delta: { tone: 0.25 } },
    { name: 'Dark', tag: 'dark', delta: { tone: -0.25 } },
    { name: 'Wide', tag: 'wide', delta: { spread: 0.25, room: 0.25 } },
    { name: 'Tight', tag: 'tight', delta: { spread: -0.25, decay: -0.2, room: -0.2 } },
    { name: 'Room', tag: 'wide', delta: { room: 0.4 } },
    { name: 'Short', tag: 'short', delta: { decay: -0.25 } },
    { name: 'Long', tag: 'long', delta: { decay: 0.3 } },
    { name: 'Dusty', tag: 'dusty', delta: { tone: -0.15, room: 0.15 } },
  ],
  hat: [
    { name: 'Bright', tag: 'bright', delta: { tone: 0.2, metal: 0.2 } },
    { name: 'Dark', tag: 'dark', delta: { tone: -0.25 } },
    { name: 'Tight', tag: 'tight', delta: { decay: -0.2 } },
    { name: 'Loose', tag: 'long', delta: { decay: 0.15 } },
    { name: 'Metal', tag: 'hard', delta: { metal: 0.3 } },
    { name: 'Soft', tag: 'soft', delta: { metal: -0.3, tone: -0.1 } },
    { name: 'High', tag: 'bright', delta: { tune: 0.2 } },
    { name: 'Low', tag: 'dark', delta: { tune: -0.2 } },
    { name: 'Dusty', tag: 'dusty', delta: { tone: -0.2, metal: -0.15 } },
    { name: 'Clean', tag: 'clean', delta: { metal: -0.1, tone: 0.1 } },
  ],
  openhat: [
    { name: 'Bright', tag: 'bright', delta: { tone: 0.2, metal: 0.15 } },
    { name: 'Dark', tag: 'dark', delta: { tone: -0.25 } },
    { name: 'Short', tag: 'short', delta: { decay: -0.15 } },
    { name: 'Long', tag: 'long', delta: { decay: 0.15 } },
    { name: 'Metal', tag: 'hard', delta: { metal: 0.3 } },
    { name: 'Soft', tag: 'soft', delta: { metal: -0.3 } },
    { name: 'Dusty', tag: 'dusty', delta: { tone: -0.2, metal: -0.1 } },
  ],
  perc: [
    { name: 'High', tag: 'bright', delta: { tune: 0.2 } },
    { name: 'Low', tag: 'dark', delta: { tune: -0.2 } },
    { name: 'Short', tag: 'short', delta: { decay: -0.2 } },
    { name: 'Long', tag: 'long', delta: { decay: 0.25 } },
    { name: 'Noisy', tag: 'dusty', delta: { noise: 0.3 } },
    { name: 'Pure', tag: 'clean', delta: { noise: -0.3 } },
    { name: 'Bendy', tag: 'warm', delta: { bend: 0.3 } },
    { name: 'Hard', tag: 'hard', delta: { shape: 0.3 } },
  ],
  '808': [
    { name: 'Long', tag: 'long', delta: { decay: 0.2 } },
    { name: 'Short', tag: 'short', delta: { decay: -0.25 } },
    { name: 'Dirty', tag: 'distorted', delta: { drive: 0.35 } },
    { name: 'Clean', tag: 'clean', delta: { drive: -0.3 } },
    { name: 'Dark', tag: 'dark', delta: { tone: -0.25 } },
    { name: 'Bright', tag: 'bright', delta: { tone: 0.25 } },
    { name: 'Punch', tag: 'hard', delta: { punch: 0.25, click: 0.2 } },
    { name: 'Soft', tag: 'soft', delta: { punch: -0.2, click: -0.2 } },
    { name: 'Boomy', tag: 'warm', delta: { decay: 0.1, tone: -0.15 } },
    { name: 'Hard', tag: 'hard', delta: { drive: 0.2, punch: 0.2 } },
  ],
  fx: [
    { name: 'Long', tag: 'long', delta: { length: 0.25 } },
    { name: 'Short', tag: 'short', delta: { length: -0.25 } },
    { name: 'Bright', tag: 'bright', delta: { tone: 0.3 } },
    { name: 'Dark', tag: 'dark', delta: { tone: -0.3 } },
    { name: 'Noisy', tag: 'dusty', delta: { noise: 0.25 } },
    { name: 'Tonal', tag: 'clean', delta: { noise: -0.35 } },
  ],
  synth: [
    { name: 'Bright', tag: 'bright', delta: { cutoff: 0.2 } },
    { name: 'Dark', tag: 'dark', delta: { cutoff: -0.2 } },
    { name: 'Soft', tag: 'soft', delta: { attack: 0.15 } },
    { name: 'Short', tag: 'short', delta: { decay: -0.2, release: -0.15 } },
    { name: 'Long', tag: 'long', delta: { release: 0.2 } },
    { name: 'Wide', tag: 'wide', delta: { detune: 0.3 } },
    { name: 'Vintage', tag: 'dusty', delta: { vibrato: 0.2, cutoff: -0.1 } },
  ],
};

/** Gatunki rozpoznawane w tagach (reszta tagów to charakter albo instrument). */
export const GENRES = ['trap', 'drill', 'boom bap', 'lo-fi', 'soul chop', 'r&b', 'pop', 'house', 'electronic', 'minimal', 'laid-back'] as const;
/** Charakter dźwięku — filtry w przeglądarce. */
export const CHARACTERS = ['dark', 'bright', 'warm', 'dusty', 'clean', 'hard', 'soft', 'tight', 'wide', 'long', 'short', 'distorted'] as const;

function shift(spec: ParamSpec, value: number, delta: number): number {
  if (spec.curve === 'log' && spec.min > 0) {
    const lo = Math.log(spec.min);
    const hi = Math.log(spec.max);
    const t = (Math.log(Math.max(spec.min, value)) - lo) / (hi - lo);
    return Math.exp(lo + Math.min(1, Math.max(0, t + delta)) * (hi - lo));
  }
  const t = (value - spec.min) / (spec.max - spec.min);
  return spec.min + Math.min(1, Math.max(0, t + delta)) * (spec.max - spec.min);
}

function round(v: number): number {
  const a = Math.abs(v);
  const digits = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
  return Number(v.toFixed(digits));
}

export function applyMod(p: SoundPreset, mod: Mod): Params {
  const specs = getGenerator(p.kind).params;
  const out: Params = { ...p.params };
  for (const [id, d] of Object.entries(mod.delta)) {
    const spec = specs.find((s) => s.id === id);
    if (!spec) continue;
    out[id] = round(shift(spec, out[id] ?? spec.default, d));
  }
  return out;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Warianty archetypów + kolejne wersje pętli. Kolejność i identyfikatory są stałe (projekty mogą się do nich odwoływać). */
export function buildFactory(archetypes: readonly SoundPreset[]): SoundPreset[] {
  const out: SoundPreset[] = [];
  for (const a of archetypes) {
    out.push(a);
    if (a.category === 'loop') {
      for (const [i, v] of ['B', 'C'].entries()) out.push({ ...a, id: `${a.id}-${v.toLowerCase()}`, name: `${a.name} ${v}`, seed: a.seed * 10 + i + 1 });
      continue;
    }
    for (const [i, mod] of MODS[a.category].entries()) {
      const tags = [...new Set([...a.tags.filter((t) => !(CHARACTERS as readonly string[]).includes(t) || t !== opposite(mod.tag)), mod.tag])];
      out.push({ ...a, id: `${a.id}-${slug(mod.name)}`, name: `${a.name} ${mod.name}`, params: applyMod(a, mod), seed: a.seed * 100 + i + 1, tags });
    }
  }
  return out;
}

function opposite(tag: string): string {
  const pairs: Record<string, string> = { dark: 'bright', bright: 'dark', hard: 'soft', soft: 'hard', long: 'short', short: 'long', clean: 'dusty', dusty: 'clean', tight: 'wide', wide: 'tight' };
  return pairs[tag] ?? '';
}

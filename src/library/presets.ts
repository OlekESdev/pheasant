import type { LoopStyleId } from '../instruments/loops';
import type { GeneratorKind, Params } from '../instruments/types';
import { buildFactory } from './factory';

// Archetypy biblioteki: ręcznie dobrane ustawienia generatorów. Z nich `factory.ts` robi ~400 wariantów.

export type SoundCategory = 'kick' | 'snare' | 'clap' | 'hat' | 'openhat' | 'perc' | '808' | 'fx' | 'synth' | 'loop';

export interface SoundPreset {
  id: string;
  name: string;
  category: SoundCategory;
  kind: GeneratorKind;
  params: Params;
  seed: number;
  /** Gatunki i charakter, po polsku/angielsku, używane w wyszukiwarce. */
  tags: string[];
  volume?: number;
  /** Dla kategorii „loop”: styl generowanej pętli do cięcia. */
  loop?: LoopStyleId;
}

const p = (
  id: string,
  name: string,
  category: SoundCategory,
  kind: GeneratorKind,
  params: Params,
  seed: number,
  tags: string[],
  volume?: number,
): SoundPreset => ({ id, name, category, kind, params, seed, tags, ...(volume !== undefined ? { volume } : {}) });

export const ARCHETYPES: readonly SoundPreset[] = [
  // Kick
  p('kick-trap-punch', 'Kick Trap Punch', 'kick', 'kick', { tune: 52, punch: 0.75, decay: 0.42, click: 0.45, drive: 0.35 }, 11, ['trap', 'drill', 'punch', 'hard']),
  p('kick-boombap-dusty', 'Kick Boom Bap Dusty', 'kick', 'kick', { tune: 58, punch: 0.45, decay: 0.32, click: 0.2, drive: 0.55 }, 12, ['boom bap', 'lo-fi', 'dusty', 'warm']),
  p('kick-lofi-soft', 'Kick Lo-fi Soft', 'kick', 'kick', { tune: 48, punch: 0.3, decay: 0.38, click: 0.05, drive: 0.15 }, 13, ['lo-fi', 'soft', 'laid-back']),
  p('kick-house-tight', 'Kick House Tight', 'kick', 'kick', { tune: 55, punch: 0.6, decay: 0.3, click: 0.5, drive: 0.2 }, 14, ['house', 'electronic', 'clean']),
  p('kick-soul-thump', 'Kick Soul Thump', 'kick', 'kick', { tune: 62, punch: 0.5, decay: 0.26, click: 0.3, drive: 0.65 }, 15, ['soul chop', 'boom bap', 'warm']),
  p('kick-sub-long', 'Kick Sub Long', 'kick', 'kick', { tune: 42, punch: 0.55, decay: 1.1, click: 0.25, drive: 0.1 }, 16, ['trap', 'minimal', 'dark']),
  // Snare
  p('snare-trap-crack', 'Snare Trap Crack', 'snare', 'snare', { tune: 210, tone: 0.75, snappy: 0.8, body: 0.4, decay: 0.18 }, 21, ['trap', 'drill', 'bright']),
  p('snare-boombap-fat', 'Snare Boom Bap Fat', 'snare', 'snare', { tune: 180, tone: 0.45, snappy: 0.6, body: 0.75, decay: 0.24 }, 22, ['boom bap', 'soul chop', 'warm']),
  p('snare-lofi-rim', 'Snare Lo-fi Rim', 'snare', 'snare', { tune: 300, tone: 0.3, snappy: 0.35, body: 0.6, decay: 0.09 }, 23, ['lo-fi', 'soft', 'dusty']),
  p('snare-pop-bright', 'Snare Pop Bright', 'snare', 'snare', { tune: 230, tone: 0.9, snappy: 0.7, body: 0.5, decay: 0.28 }, 24, ['pop', 'r&b', 'clean']),
  p('snare-drill-tight', 'Snare Drill Tight', 'snare', 'snare', { tune: 250, tone: 0.8, snappy: 0.9, body: 0.3, decay: 0.12 }, 25, ['drill', 'dark', 'tight']),
  // Clap
  p('clap-trap', 'Clap Trap', 'clap', 'clap', { tone: 1300, spread: 9, decay: 0.22, room: 0.25 }, 31, ['trap', 'pop', 'bright']),
  p('clap-wide-room', 'Clap Wide Room', 'clap', 'clap', { tone: 1100, spread: 14, decay: 0.45, room: 0.7 }, 32, ['r&b', 'pop', 'wide']),
  p('clap-tight', 'Clap Tight', 'clap', 'clap', { tone: 1800, spread: 6, decay: 0.12, room: 0.1 }, 33, ['drill', 'house', 'tight']),
  p('clap-lofi', 'Clap Lo-fi', 'clap', 'clap', { tone: 900, spread: 11, decay: 0.2, room: 0.35 }, 34, ['lo-fi', 'dusty', 'soft']),
  // Hi-hat
  p('hat-trap-closed', 'Hi-hat Trap', 'hat', 'hat', { tune: 1.1, decay: 0.045, metal: 0.65, tone: 8000 }, 41, ['trap', 'drill', 'bright'], -10),
  p('hat-boombap-closed', 'Hi-hat Boom Bap', 'hat', 'hat', { tune: 0.95, decay: 0.07, metal: 0.4, tone: 6200 }, 42, ['boom bap', 'lo-fi', 'dusty'], -10),
  p('hat-crisp', 'Hi-hat Crisp', 'hat', 'hat', { tune: 1.3, decay: 0.03, metal: 0.8, tone: 9500 }, 43, ['house', 'pop', 'clean'], -11),
  p('hat-soft', 'Hi-hat Soft', 'hat', 'hat', { tune: 0.85, decay: 0.05, metal: 0.2, tone: 5500 }, 44, ['lo-fi', 'laid-back', 'soft'], -12),
  // Open hat
  p('openhat-trap', 'Open Hat Trap', 'openhat', 'hat', { tune: 1.05, decay: 0.38, metal: 0.65, tone: 7500 }, 51, ['trap', 'drill'], -12),
  p('openhat-long', 'Open Hat Long', 'openhat', 'hat', { tune: 0.95, decay: 0.8, metal: 0.55, tone: 6500 }, 52, ['house', 'electronic'], -13),
  p('openhat-dusty', 'Open Hat Dusty', 'openhat', 'hat', { tune: 0.9, decay: 0.3, metal: 0.3, tone: 5200 }, 53, ['boom bap', 'lo-fi', 'dusty'], -13),
  // Perc
  p('perc-rim', 'Rimshot', 'perc', 'perc', { tune: 900, decay: 0.05, shape: 0.7, noise: 0.5, bend: 0.2 }, 61, ['boom bap', 'drill', 'tight'], -9),
  p('perc-tom-low', 'Tom Low', 'perc', 'perc', { tune: 110, decay: 0.35, shape: 0.1, noise: 0.15, bend: 0.6 }, 62, ['trap', 'r&b', 'warm'], -8),
  p('perc-woodblock', 'Woodblock', 'perc', 'perc', { tune: 1100, decay: 0.06, shape: 0.4, noise: 0.1, bend: 0.1 }, 63, ['lo-fi', 'laid-back'], -11),
  p('perc-conga', 'Conga', 'perc', 'perc', { tune: 330, decay: 0.18, shape: 0.2, noise: 0.25, bend: 0.4 }, 64, ['r&b', 'house', 'warm'], -9),
  p('perc-click', 'Click Perc', 'perc', 'perc', { tune: 1400, decay: 0.03, shape: 0.9, noise: 0.6, bend: 0 }, 65, ['drill', 'minimal', 'dark'], -12),
  // 808
  p('808-trap-long', '808 Trap Long', '808', 'bass808', { decay: 1.8, punch: 0.5, drive: 0.3, tone: 1500, click: 0.25 }, 71, ['trap', 'drill', 'dark']),
  p('808-distorted', '808 Distorted', '808', 'bass808', { decay: 1.4, punch: 0.6, drive: 0.85, tone: 3000, click: 0.3 }, 72, ['trap', 'minimal', 'distorted', 'hard']),
  p('808-clean-sub', '808 Clean Sub', '808', 'bass808', { decay: 1.2, punch: 0.25, drive: 0.05, tone: 600, click: 0.1 }, 73, ['r&b', 'pop', 'clean']),
  p('808-short-punch', '808 Short Punch', '808', 'bass808', { decay: 0.5, punch: 0.8, drive: 0.4, tone: 1800, click: 0.45 }, 74, ['drill', 'boom bap', 'tight']),
  p('808-warm-laidback', '808 Warm', '808', 'bass808', { decay: 2.2, punch: 0.35, drive: 0.2, tone: 900, click: 0.15 }, 75, ['laid-back', 'lo-fi', 'warm']),
  // FX
  p('fx-riser', 'Riser', 'fx', 'fx', { length: 2, direction: 1, tone: 0.6, noise: 0.75 }, 81, ['transition', 'electronic'], -12),
  p('fx-downlifter', 'Downlifter', 'fx', 'fx', { length: 1.5, direction: 0, tone: 0.5, noise: 0.8 }, 82, ['transition', 'trap'], -12),
  p('fx-zap', 'Zap', 'fx', 'fx', { length: 0.3, direction: 0, tone: 0.9, noise: 0.1 }, 83, ['electronic', 'trap'], -14),
  p('fx-sweep-short', 'Sweep Short', 'fx', 'fx', { length: 0.7, direction: 1, tone: 0.3, noise: 0.9 }, 84, ['transition', 'house'], -13),
  // Syntezator (fale: 0 sinus, 1 trójkąt, 2 piła, 3 kwadrat)
  p('syn-soul-keys', 'Soul Keys', 'synth', 'synth', { wave1: 0, wave2: 1, semi2: 12, detune: 4, mix: 0.3, cutoff: 3200, reso: 0.1, envAmt: 0.35, attack: 0.004, decay: 1.2, sustain: 0.35, release: 0.5, vibrato: 0.1, level: 0.6 }, 91, ['soul chop', 'r&b', 'lo-fi', 'warm', 'keys'], -8),
  p('syn-pad-warm', 'Pad Warm', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 16, mix: 0.5, cutoff: 1600, reso: 0.15, envAmt: 0.15, attack: 0.7, decay: 2, sustain: 0.85, release: 1.6, vibrato: 0.1, level: 0.45 }, 92, ['laid-back', 'r&b', 'lo-fi', 'pad'], -10),
  p('syn-pad-dark', 'Pad Dark', 'synth', 'synth', { wave1: 1, wave2: 2, semi2: -12, detune: 10, mix: 0.4, cutoff: 700, reso: 0.3, envAmt: 0.1, attack: 1, decay: 2, sustain: 0.9, release: 2, vibrato: 0, level: 0.5 }, 93, ['drill', 'trap', 'dark', 'pad'], -10),
  p('syn-pluck', 'Pluck', 'synth', 'synth', { wave1: 2, wave2: 3, semi2: 12, detune: 6, mix: 0.35, cutoff: 900, reso: 0.35, envAmt: 0.8, attack: 0.002, decay: 0.28, sustain: 0, release: 0.25, vibrato: 0, level: 0.55 }, 94, ['trap', 'pop', 'electronic', 'pluck'], -9),
  p('syn-bell', 'Bell', 'synth', 'synth', { wave1: 0, wave2: 0, semi2: 19, detune: 2, mix: 0.35, cutoff: 9000, reso: 0, envAmt: 0, attack: 0.002, decay: 1.6, sustain: 0, release: 1.2, vibrato: 0, level: 0.6 }, 95, ['trap', 'drill', 'dark', 'bell'], -9),
  p('syn-lead', 'Lead Saw', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 14, mix: 0.5, cutoff: 4500, reso: 0.25, envAmt: 0.3, attack: 0.01, decay: 0.4, sustain: 0.7, release: 0.3, vibrato: 0.35, level: 0.45 }, 96, ['pop', 'electronic', 'lead', 'bright'], -10),
  p('syn-bass', 'Bass Mono', 'synth', 'synth', { wave1: 3, wave2: 2, semi2: -12, detune: 3, mix: 0.45, cutoff: 650, reso: 0.25, envAmt: 0.4, attack: 0.004, decay: 0.3, sustain: 0.75, release: 0.12, vibrato: 0, level: 0.6 }, 97, ['boom bap', 'house', 'r&b', 'bass'], -8),
  p('syn-choir', 'Choir Aah', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 12, mix: 0.5, cutoff: 5000, reso: 0, envAmt: 0, attack: 0.45, decay: 1.5, sustain: 0.9, release: 1.1, vibrato: 0.45, formant: 1, level: 0.6 }, 98, ['soul chop', 'choir', 'epic', 'dark'], -8),
  // Pętle do cięcia (generowane w tonacji i tempie projektu)
  { id: 'loop-soul', name: 'Pętla Soul Keys', category: 'loop', kind: 'sampler', params: {}, seed: 201, tags: ['soul chop', 'warm', 'dusty', 'vinyl'], loop: 'soul', volume: -6 },
  { id: 'loop-choir', name: 'Pętla Chór', category: 'loop', kind: 'sampler', params: {}, seed: 202, tags: ['soul chop', 'choir', 'epic'], loop: 'choir', volume: -6 },
  { id: 'loop-strings', name: 'Pętla Smyczki', category: 'loop', kind: 'sampler', params: {}, seed: 203, tags: ['soul chop', 'strings', 'dark', 'drill'], loop: 'strings', volume: -7 },
  { id: 'loop-lofi', name: 'Pętla Lo-fi Piano', category: 'loop', kind: 'sampler', params: {}, seed: 204, tags: ['lo-fi', 'laid-back', 'piano', 'dusty'], loop: 'lofi', volume: -6 },
  { id: 'loop-guitar', name: 'Pętla Gitara', category: 'loop', kind: 'sampler', params: {}, seed: 205, tags: ['r&b', 'laid-back', 'guitar', 'warm'], loop: 'guitar', volume: -6 },
];

export const PRESETS: readonly SoundPreset[] = buildFactory(ARCHETYPES);

export const CATEGORIES: readonly SoundCategory[] = ['kick', 'snare', 'clap', 'hat', 'openhat', 'perc', '808', 'fx', 'synth', 'loop'];

/** Polskie słowa, które też znajdą dźwięk (np. „stopa” → kick, „ciemny” → dark). */
const SYNONYMS: Record<string, string> = {
  kick: 'stopa bęben',
  snare: 'werbel',
  clap: 'klaśnięcie klask',
  hat: 'hihat hi-hat talerz',
  openhat: 'open hat otwarty talerz hihat hi-hat',
  perc: 'perkusjonalia przeszkadzajki',
  '808': 'bas basowy sub',
  fx: 'efekt przejście',
  synth: 'syntezator klawisze melodia',
  loop: 'pętla sampel chop',
  dark: 'ciemny mroczny',
  bright: 'jasny ostry',
  warm: 'ciepły',
  dusty: 'brudny zakurzony winyl',
  clean: 'czysty',
  hard: 'twardy mocny',
  soft: 'miękki delikatny',
  tight: 'krótki zwarty',
  wide: 'szeroki przestrzenny',
  long: 'długi',
  short: 'krótki',
  distorted: 'przesterowany brudny',
  choir: 'chór',
  strings: 'smyczki',
  piano: 'pianino fortepian',
  guitar: 'gitara',
  keys: 'klawisze',
  bell: 'dzwonek',
};

export function fold(s: string): string {
  return s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const INDEX = new Map<string, string>(
  PRESETS.map((s) => [s.id, fold(`${s.name} ${s.category} ${SYNONYMS[s.category] ?? ''} ${s.tags.map((t) => `${t} ${SYNONYMS[t] ?? ''}`).join(' ')}`)]),
);

export interface PresetFilter {
  category?: SoundCategory | 'all';
  genre?: string | null;
  character?: string | null;
}

/** Wyszukiwanie po nazwie, tagach i polskich synonimach; wszystkie słowa zapytania muszą pasować. */
export function searchPresets(query: string, category: SoundCategory | 'all' = 'all', filter: Omit<PresetFilter, 'category'> = {}): SoundPreset[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return PRESETS.filter((s) => {
    if (category !== 'all' && s.category !== category) return false;
    if (filter.genre && !s.tags.includes(filter.genre)) return false;
    if (filter.character && !s.tags.includes(filter.character)) return false;
    const hay = INDEX.get(s.id)!;
    return words.every((w) => hay.includes(w));
  });
}

export function findPreset(id: string): SoundPreset | undefined {
  return PRESETS.find((s) => s.id === id);
}

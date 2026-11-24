import type { GeneratorKind, Params } from '../instruments/types';

// Podstawowa biblioteka (etap 2): gotowe ustawienia generatorów. Pełna biblioteka ~400 dźwięków w etapie 8.

export type SoundCategory = 'kick' | 'snare' | 'clap' | 'hat' | 'openhat' | 'perc' | '808' | 'fx';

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

export const PRESETS: readonly SoundPreset[] = [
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
];

export const CATEGORIES: readonly SoundCategory[] = ['kick', 'snare', 'clap', 'hat', 'openhat', 'perc', '808', 'fx'];

/** Wyszukiwanie po nazwie i tagach; wszystkie słowa zapytania muszą pasować. */
export function searchPresets(query: string, category: SoundCategory | 'all'): SoundPreset[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return PRESETS.filter((s) => {
    if (category !== 'all' && s.category !== category) return false;
    const hay = `${s.name} ${s.tags.join(' ')} ${s.category}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export function findPreset(id: string): SoundPreset | undefined {
  return PRESETS.find((s) => s.id === id);
}

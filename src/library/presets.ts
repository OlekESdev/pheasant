import type { LoopStyleId } from '../instruments/loops';
import type { GeneratorKind, Params } from '../instruments/types';
import { buildFactory } from './factory';
import { t } from '../locale/lang';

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
  p('kick-drill-knock', 'Kick Drill Knock', 'kick', 'kick', { tune: 64, punch: 0.85, decay: 0.2, click: 0.6, drive: 0.45 }, 17, ['drill', 'trap', 'tight', 'hard']),
  p('kick-rnb-round', 'Kick R&B Round', 'kick', 'kick', { tune: 50, punch: 0.4, decay: 0.5, click: 0.12, drive: 0.1 }, 18, ['r&b', 'pop', 'warm', 'soft']),
  p('kick-crunch', 'Kick Crunch', 'kick', 'kick', { tune: 56, punch: 0.7, decay: 0.36, click: 0.4, drive: 0.9 }, 19, ['trap', 'electronic', 'distorted', 'hard']),
  p('kick-techno', 'Kick Techno', 'kick', 'kick', { tune: 46, punch: 0.9, decay: 0.34, click: 0.7, drive: 0.3 }, 110, ['house', 'electronic', 'hard']),
  p('kick-vinyl', 'Kick Vinyl', 'kick', 'kick', { tune: 66, punch: 0.35, decay: 0.22, click: 0.15, drive: 0.75 }, 111, ['boom bap', 'lo-fi', 'soul chop', 'dusty']),
  p('kick-808-boom', 'Kick 808 Boom', 'kick', 'kick', { tune: 40, punch: 0.5, decay: 1.4, click: 0.15, drive: 0.2 }, 112, ['trap', 'minimal', 'r&b', 'long']),
  // Snare
  p('snare-trap-crack', 'Snare Trap Crack', 'snare', 'snare', { tune: 210, tone: 0.75, snappy: 0.8, body: 0.4, decay: 0.18 }, 21, ['trap', 'drill', 'bright']),
  p('snare-boombap-fat', 'Snare Boom Bap Fat', 'snare', 'snare', { tune: 180, tone: 0.45, snappy: 0.6, body: 0.75, decay: 0.24 }, 22, ['boom bap', 'soul chop', 'warm']),
  p('snare-lofi-rim', 'Snare Lo-fi Rim', 'snare', 'snare', { tune: 300, tone: 0.3, snappy: 0.35, body: 0.6, decay: 0.09 }, 23, ['lo-fi', 'soft', 'dusty']),
  p('snare-pop-bright', 'Snare Pop Bright', 'snare', 'snare', { tune: 230, tone: 0.9, snappy: 0.7, body: 0.5, decay: 0.28 }, 24, ['pop', 'r&b', 'clean']),
  p('snare-drill-tight', 'Snare Drill Tight', 'snare', 'snare', { tune: 250, tone: 0.8, snappy: 0.9, body: 0.3, decay: 0.12 }, 25, ['drill', 'dark', 'tight']),
  p('snare-rnb-snap', 'Snare R&B Snap', 'snare', 'snare', { tune: 240, tone: 0.6, snappy: 0.85, body: 0.35, decay: 0.14 }, 26, ['r&b', 'pop', 'tight', 'clean']),
  p('snare-tape', 'Snare Tape', 'snare', 'snare', { tune: 170, tone: 0.25, snappy: 0.5, body: 0.85, decay: 0.2 }, 27, ['lo-fi', 'boom bap', 'warm', 'dusty']),
  p('snare-big-room', 'Snare Big Room', 'snare', 'snare', { tune: 190, tone: 0.7, snappy: 0.75, body: 0.7, decay: 0.5 }, 28, ['pop', 'electronic', 'wide', 'long']),
  p('snare-house-crisp', 'Snare House Crisp', 'snare', 'snare', { tune: 260, tone: 0.95, snappy: 0.95, body: 0.2, decay: 0.1 }, 29, ['house', 'electronic', 'bright', 'tight']),
  p('snare-soul-crack', 'Snare Soul Crack', 'snare', 'snare', { tune: 205, tone: 0.55, snappy: 0.7, body: 0.6, decay: 0.16 }, 210, ['soul chop', 'boom bap', 'warm']),
  // Clap
  p('clap-trap', 'Clap Trap', 'clap', 'clap', { tone: 1300, spread: 9, decay: 0.22, room: 0.25 }, 31, ['trap', 'pop', 'bright']),
  p('clap-wide-room', 'Clap Wide Room', 'clap', 'clap', { tone: 1100, spread: 14, decay: 0.45, room: 0.7 }, 32, ['r&b', 'pop', 'wide']),
  p('clap-tight', 'Clap Tight', 'clap', 'clap', { tone: 1800, spread: 6, decay: 0.12, room: 0.1 }, 33, ['drill', 'house', 'tight']),
  p('clap-lofi', 'Clap Lo-fi', 'clap', 'clap', { tone: 900, spread: 11, decay: 0.2, room: 0.35 }, 34, ['lo-fi', 'dusty', 'soft']),
  p('clap-snap', 'Finger Snap', 'clap', 'clap', { tone: 2600, spread: 4, decay: 0.09, room: 0.15 }, 35, ['r&b', 'laid-back', 'tight', 'clean']),
  p('clap-stadium', 'Clap Stadium', 'clap', 'clap', { tone: 1000, spread: 20, decay: 0.7, room: 0.9 }, 36, ['pop', 'electronic', 'wide', 'long']),
  p('clap-drill', 'Clap Drill', 'clap', 'clap', { tone: 1600, spread: 7, decay: 0.16, room: 0.2 }, 37, ['drill', 'trap', 'dark', 'tight']),
  // Hi-hat
  p('hat-trap-closed', 'Hi-hat Trap', 'hat', 'hat', { tune: 1.1, decay: 0.045, metal: 0.65, tone: 8000 }, 41, ['trap', 'drill', 'bright'], -10),
  p('hat-boombap-closed', 'Hi-hat Boom Bap', 'hat', 'hat', { tune: 0.95, decay: 0.07, metal: 0.4, tone: 6200 }, 42, ['boom bap', 'lo-fi', 'dusty'], -10),
  p('hat-crisp', 'Hi-hat Crisp', 'hat', 'hat', { tune: 1.3, decay: 0.03, metal: 0.8, tone: 9500 }, 43, ['house', 'pop', 'clean'], -11),
  p('hat-soft', 'Hi-hat Soft', 'hat', 'hat', { tune: 0.85, decay: 0.05, metal: 0.2, tone: 5500 }, 44, ['lo-fi', 'laid-back', 'soft'], -12),
  p('hat-shaker', 'Shaker', 'hat', 'hat', { tune: 0.8, decay: 0.09, metal: 0.05, tone: 6800 }, 45, ['r&b', 'laid-back', 'house', 'soft'], -12),
  p('hat-drill-thin', 'Hi-hat Drill Thin', 'hat', 'hat', { tune: 1.45, decay: 0.025, metal: 0.75, tone: 10200 }, 46, ['drill', 'trap', 'tight', 'bright'], -11),
  p('hat-vinyl', 'Hi-hat Vinyl', 'hat', 'hat', { tune: 0.9, decay: 0.06, metal: 0.3, tone: 4800 }, 47, ['soul chop', 'boom bap', 'lo-fi', 'dusty'], -10),
  p('hat-pedal', 'Hi-hat Pedal', 'hat', 'hat', { tune: 1, decay: 0.12, metal: 0.5, tone: 7000 }, 48, ['pop', 'r&b', 'clean'], -12),
  // Open hat
  p('openhat-trap', 'Open Hat Trap', 'openhat', 'hat', { tune: 1.05, decay: 0.38, metal: 0.65, tone: 7500 }, 51, ['trap', 'drill'], -12),
  p('openhat-long', 'Open Hat Long', 'openhat', 'hat', { tune: 0.95, decay: 0.8, metal: 0.55, tone: 6500 }, 52, ['house', 'electronic'], -13),
  p('openhat-dusty', 'Open Hat Dusty', 'openhat', 'hat', { tune: 0.9, decay: 0.3, metal: 0.3, tone: 5200 }, 53, ['boom bap', 'lo-fi', 'dusty'], -13),
  p('openhat-sizzle', 'Open Hat Sizzle', 'openhat', 'hat', { tune: 1.25, decay: 0.55, metal: 0.85, tone: 9000 }, 54, ['pop', 'electronic', 'bright'], -13),
  p('openhat-ride', 'Ride', 'openhat', 'hat', { tune: 0.8, decay: 1.1, metal: 0.9, tone: 6000 }, 55, ['boom bap', 'soul chop', 'r&b', 'long'], -14),
  // Perc
  p('perc-rim', 'Rimshot', 'perc', 'perc', { tune: 900, decay: 0.05, shape: 0.7, noise: 0.5, bend: 0.2 }, 61, ['boom bap', 'drill', 'tight'], -9),
  p('perc-tom-low', 'Tom Low', 'perc', 'perc', { tune: 110, decay: 0.35, shape: 0.1, noise: 0.15, bend: 0.6 }, 62, ['trap', 'r&b', 'warm'], -8),
  p('perc-woodblock', 'Woodblock', 'perc', 'perc', { tune: 1100, decay: 0.06, shape: 0.4, noise: 0.1, bend: 0.1 }, 63, ['lo-fi', 'laid-back'], -11),
  p('perc-conga', 'Conga', 'perc', 'perc', { tune: 330, decay: 0.18, shape: 0.2, noise: 0.25, bend: 0.4 }, 64, ['r&b', 'house', 'warm'], -9),
  p('perc-click', 'Click Perc', 'perc', 'perc', { tune: 1400, decay: 0.03, shape: 0.9, noise: 0.6, bend: 0 }, 65, ['drill', 'minimal', 'dark'], -12),
  p('perc-cowbell', 'Cowbell', 'perc', 'perc', { tune: 560, decay: 0.2, shape: 0.85, noise: 0.05, bend: 0 }, 66, ['trap', 'house', 'electronic', 'bright'], -11),
  p('perc-bongo', 'Bongo', 'perc', 'perc', { tune: 420, decay: 0.12, shape: 0.15, noise: 0.2, bend: 0.3 }, 67, ['laid-back', 'r&b', 'lo-fi', 'warm'], -9),
  p('perc-tom-rack', 'Tom Rack', 'perc', 'perc', { tune: 190, decay: 0.3, shape: 0.1, noise: 0.15, bend: 0.55 }, 68, ['pop', 'trap', 'warm'], -8),
  p('perc-clave', 'Clave', 'perc', 'perc', { tune: 1250, decay: 0.045, shape: 0.25, noise: 0.02, bend: 0.05 }, 69, ['house', 'r&b', 'clean', 'tight'], -11),
  p('perc-triangle', 'Triangle', 'perc', 'perc', { tune: 1400, decay: 0.6, shape: 0.6, noise: 0, bend: 0 }, 610, ['pop', 'laid-back', 'bright', 'long'], -14),
  p('perc-zap-tom', 'Laser Tom', 'perc', 'perc', { tune: 260, decay: 0.25, shape: 0.5, noise: 0.05, bend: 1 }, 611, ['electronic', 'trap', 'hard'], -10),
  p('perc-knock', 'Knock', 'perc', 'perc', { tune: 150, decay: 0.07, shape: 0.6, noise: 0.35, bend: 0.25 }, 612, ['drill', 'boom bap', 'dark', 'tight'], -8),
  // 808
  p('808-trap-long', '808 Trap Long', '808', 'bass808', { decay: 1.8, punch: 0.5, drive: 0.3, tone: 1500, click: 0.25 }, 71, ['trap', 'drill', 'dark']),
  p('808-distorted', '808 Distorted', '808', 'bass808', { decay: 1.4, punch: 0.6, drive: 0.85, tone: 3000, click: 0.3 }, 72, ['trap', 'minimal', 'distorted', 'hard']),
  p('808-clean-sub', '808 Clean Sub', '808', 'bass808', { decay: 1.2, punch: 0.25, drive: 0.05, tone: 600, click: 0.1 }, 73, ['r&b', 'pop', 'clean']),
  p('808-short-punch', '808 Short Punch', '808', 'bass808', { decay: 0.5, punch: 0.8, drive: 0.4, tone: 1800, click: 0.45 }, 74, ['drill', 'boom bap', 'tight']),
  p('808-warm-laidback', '808 Warm', '808', 'bass808', { decay: 2.2, punch: 0.35, drive: 0.2, tone: 900, click: 0.15 }, 75, ['laid-back', 'lo-fi', 'warm']),
  p('808-drill-glide', '808 Drill Glide', '808', 'bass808', { decay: 1.1, punch: 0.7, drive: 0.5, tone: 2200, click: 0.4, glide: 0.16 }, 76, ['drill', 'trap', 'dark', 'hard']),
  p('808-growl', '808 Growl', '808', 'bass808', { decay: 1.6, punch: 0.55, drive: 1, tone: 4500, click: 0.35 }, 77, ['trap', 'electronic', 'distorted', 'hard']),
  p('808-rnb-round', '808 R&B Round', '808', 'bass808', { decay: 1.5, punch: 0.2, drive: 0.1, tone: 450, click: 0.05 }, 78, ['r&b', 'pop', 'soft', 'warm']),
  p('808-pluck', '808 Pluck', '808', 'bass808', { decay: 0.32, punch: 0.9, drive: 0.25, tone: 1300, click: 0.55 }, 79, ['house', 'pop', 'tight', 'short']),
  p('808-boombap-sub', '808 Boom Bap Sub', '808', 'bass808', { decay: 0.8, punch: 0.4, drive: 0.45, tone: 700, click: 0.2 }, 710, ['boom bap', 'soul chop', 'lo-fi', 'warm']),
  p('808-endless', '808 Endless', '808', 'bass808', { decay: 3.3, punch: 0.45, drive: 0.3, tone: 1100, click: 0.2 }, 711, ['trap', 'minimal', 'dark', 'long']),
  // FX
  p('fx-riser', 'Riser', 'fx', 'fx', { length: 2, direction: 1, tone: 0.6, noise: 0.75 }, 81, ['transition', 'electronic'], -12),
  p('fx-downlifter', 'Downlifter', 'fx', 'fx', { length: 1.5, direction: 0, tone: 0.5, noise: 0.8 }, 82, ['transition', 'trap'], -12),
  p('fx-zap', 'Zap', 'fx', 'fx', { length: 0.3, direction: 0, tone: 0.9, noise: 0.1 }, 83, ['electronic', 'trap'], -14),
  p('fx-sweep-short', 'Sweep Short', 'fx', 'fx', { length: 0.7, direction: 1, tone: 0.3, noise: 0.9 }, 84, ['transition', 'house'], -13),
  p('fx-impact', 'Impact', 'fx', 'fx', { length: 1.2, direction: 0, tone: 0.1, noise: 0.95 }, 85, ['transition', 'trap', 'electronic', 'dark'], -11),
  p('fx-laser', 'Laser', 'fx', 'fx', { length: 0.25, direction: 0, tone: 1, noise: 0 }, 86, ['electronic', 'pop', 'bright'], -15),
  p('fx-build-long', 'Build Up Long', 'fx', 'fx', { length: 4, direction: 1, tone: 0.75, noise: 0.6 }, 87, ['transition', 'house', 'electronic', 'long'], -13),
  p('fx-wind', 'Wind', 'fx', 'fx', { length: 3, direction: 1, tone: 0.15, noise: 1 }, 88, ['transition', 'lo-fi', 'laid-back', 'soft'], -15),
  // Syntezator (fale: 0 sinus, 1 trójkąt, 2 piła, 3 kwadrat)
  p('syn-soul-keys', 'Soul Keys', 'synth', 'synth', { wave1: 0, wave2: 1, semi2: 12, detune: 4, mix: 0.3, cutoff: 3200, reso: 0.1, envAmt: 0.35, attack: 0.004, decay: 1.2, sustain: 0.35, release: 0.5, vibrato: 0.1, level: 0.6 }, 91, ['soul chop', 'r&b', 'lo-fi', 'warm', 'keys'], -8),
  p('syn-pad-warm', 'Pad Warm', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 16, mix: 0.5, cutoff: 1600, reso: 0.15, envAmt: 0.15, attack: 0.7, decay: 2, sustain: 0.85, release: 1.6, vibrato: 0.1, level: 0.45 }, 92, ['laid-back', 'r&b', 'lo-fi', 'pad'], -10),
  p('syn-pad-dark', 'Pad Dark', 'synth', 'synth', { wave1: 1, wave2: 2, semi2: -12, detune: 10, mix: 0.4, cutoff: 700, reso: 0.3, envAmt: 0.1, attack: 1, decay: 2, sustain: 0.9, release: 2, vibrato: 0, level: 0.5 }, 93, ['drill', 'trap', 'dark', 'pad'], -10),
  p('syn-pluck', 'Pluck', 'synth', 'synth', { wave1: 2, wave2: 3, semi2: 12, detune: 6, mix: 0.35, cutoff: 900, reso: 0.35, envAmt: 0.8, attack: 0.002, decay: 0.28, sustain: 0, release: 0.25, vibrato: 0, level: 0.55 }, 94, ['trap', 'pop', 'electronic', 'pluck'], -9),
  p('syn-bell', 'Bell', 'synth', 'synth', { wave1: 0, wave2: 0, semi2: 19, detune: 2, mix: 0.35, cutoff: 9000, reso: 0, envAmt: 0, attack: 0.002, decay: 1.6, sustain: 0, release: 1.2, vibrato: 0, level: 0.6 }, 95, ['trap', 'drill', 'dark', 'bell'], -9),
  p('syn-lead', 'Lead Saw', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 14, mix: 0.5, cutoff: 4500, reso: 0.25, envAmt: 0.3, attack: 0.01, decay: 0.4, sustain: 0.7, release: 0.3, vibrato: 0.35, level: 0.45 }, 96, ['pop', 'electronic', 'lead', 'bright'], -10),
  p('syn-bass', 'Bass Mono', 'synth', 'synth', { wave1: 3, wave2: 2, semi2: -12, detune: 3, mix: 0.45, cutoff: 650, reso: 0.25, envAmt: 0.4, attack: 0.004, decay: 0.3, sustain: 0.75, release: 0.12, vibrato: 0, level: 0.6 }, 97, ['boom bap', 'house', 'r&b', 'bass'], -8),
  p('syn-choir', 'Choir Aah', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 12, mix: 0.5, cutoff: 5000, reso: 0, envAmt: 0, attack: 0.45, decay: 1.5, sustain: 0.9, release: 1.1, vibrato: 0.45, formant: 1, level: 0.6 }, 98, ['soul chop', 'choir', 'epic', 'dark'], -8),
  p('syn-piano', 'Piano', 'synth', 'synth', { wave1: 1, wave2: 2, semi2: 0, detune: 3, mix: 0.25, cutoff: 3800, reso: 0.05, envAmt: 0.5, attack: 0.002, decay: 1.6, sustain: 0.12, release: 0.45, vibrato: 0, level: 0.6 }, 99, ['pop', 'r&b', 'drill', 'piano', 'keys', 'clean'], -8),
  p('syn-grand-low', 'Grand Piano Low', 'synth', 'synth', { wave1: 1, wave2: 0, semi2: -12, detune: 2, mix: 0.3, cutoff: 1500, reso: 0.1, envAmt: 0.45, attack: 0.003, decay: 2, sustain: 0.1, release: 0.7, vibrato: 0, level: 0.65 }, 910, ['trap', 'drill', 'dark', 'piano', 'keys'], -8),
  p('syn-rhodes', 'Rhodes', 'synth', 'synth', { wave1: 0, wave2: 0, semi2: 12, detune: 5, mix: 0.2, cutoff: 2400, reso: 0.05, envAmt: 0.3, attack: 0.004, decay: 1.8, sustain: 0.3, release: 0.6, vibrato: 0.2, level: 0.65 }, 911, ['r&b', 'lo-fi', 'laid-back', 'warm', 'keys'], -8),
  p('syn-organ', 'Organ', 'synth', 'synth', { wave1: 0, wave2: 0, semi2: 12, detune: 1, mix: 0.45, cutoff: 6000, reso: 0, envAmt: 0, attack: 0.006, decay: 0.3, sustain: 1, release: 0.08, vibrato: 0.3, level: 0.5 }, 912, ['soul chop', 'boom bap', 'warm', 'keys'], -10),
  p('syn-flute', 'Flute', 'synth', 'synth', { wave1: 0, wave2: 1, semi2: 12, detune: 2, mix: 0.15, cutoff: 3000, reso: 0.1, envAmt: 0.1, attack: 0.06, decay: 0.5, sustain: 0.8, release: 0.25, vibrato: 0.5, level: 0.55 }, 913, ['trap', 'drill', 'laid-back', 'soft', 'flute'], -9),
  p('syn-brass', 'Brass', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 7, mix: 0.5, cutoff: 1800, reso: 0.1, envAmt: 0.6, attack: 0.04, decay: 0.5, sustain: 0.75, release: 0.2, vibrato: 0.15, level: 0.5 }, 914, ['soul chop', 'trap', 'pop', 'hard', 'brass'], -10),
  p('syn-strings', 'Strings', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 12, detune: 18, mix: 0.4, cutoff: 3200, reso: 0.05, envAmt: 0.1, attack: 0.35, decay: 1.5, sustain: 0.9, release: 0.9, vibrato: 0.3, level: 0.45 }, 915, ['drill', 'soul chop', 'pop', 'strings', 'wide'], -10),
  p('syn-strings-stab', 'Strings Staccato', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 12, detune: 14, mix: 0.4, cutoff: 3600, reso: 0.05, envAmt: 0.3, attack: 0.012, decay: 0.22, sustain: 0.1, release: 0.18, vibrato: 0, level: 0.5 }, 916, ['drill', 'trap', 'dark', 'strings', 'short'], -9),
  p('syn-sub', 'Sub Bass', 'synth', 'synth', { wave1: 0, wave2: 1, semi2: 0, detune: 0, mix: 0.15, cutoff: 500, reso: 0, envAmt: 0.1, attack: 0.006, decay: 0.4, sustain: 0.9, release: 0.1, vibrato: 0, level: 0.7 }, 917, ['house', 'r&b', 'lo-fi', 'bass', 'clean'], -8),
  p('syn-reese', 'Reese Bass', 'synth', 'synth', { wave1: 2, wave2: 2, semi2: 0, detune: 32, mix: 0.5, cutoff: 480, reso: 0.3, envAmt: 0.15, attack: 0.01, decay: 0.6, sustain: 0.9, release: 0.2, vibrato: 0, level: 0.55 }, 918, ['electronic', 'drill', 'dark', 'bass', 'wide'], -9),
  p('syn-lead-square', 'Lead Square', 'synth', 'synth', { wave1: 3, wave2: 3, semi2: 12, detune: 4, mix: 0.25, cutoff: 3500, reso: 0.2, envAmt: 0.2, attack: 0.005, decay: 0.3, sustain: 0.6, release: 0.15, vibrato: 0.25, level: 0.4 }, 919, ['electronic', 'pop', 'trap', 'lead', 'bright'], -11),
  p('syn-whistle', 'Whistle Lead', 'synth', 'synth', { wave1: 0, wave2: 0, semi2: 0, detune: 3, mix: 0.3, cutoff: 8000, reso: 0, envAmt: 0, attack: 0.03, decay: 0.4, sustain: 0.85, release: 0.2, vibrato: 0.6, level: 0.5 }, 920, ['trap', 'laid-back', 'minimal', 'lead', 'soft'], -10),
  p('syn-pad-glass', 'Pad Glass', 'synth', 'synth', { wave1: 1, wave2: 0, semi2: 19, detune: 9, mix: 0.3, cutoff: 7000, reso: 0.1, envAmt: 0.05, attack: 0.5, decay: 2.5, sustain: 0.7, release: 2.2, vibrato: 0.15, level: 0.45 }, 921, ['pop', 'electronic', 'r&b', 'pad', 'bright'], -11),
  p('syn-keys-lofi', 'Lo-fi Keys', 'synth', 'synth', { wave1: 1, wave2: 1, semi2: 12, detune: 12, mix: 0.3, cutoff: 1300, reso: 0.1, envAmt: 0.25, attack: 0.006, decay: 1.1, sustain: 0.25, release: 0.5, vibrato: 0.35, level: 0.65 }, 922, ['lo-fi', 'laid-back', 'boom bap', 'dusty', 'keys'], -8),
  p('syn-guitar', 'Guitar Pluck', 'synth', 'synth', { wave1: 2, wave2: 1, semi2: 0, detune: 5, mix: 0.4, cutoff: 1400, reso: 0.2, envAmt: 0.65, attack: 0.002, decay: 0.7, sustain: 0.05, release: 0.4, vibrato: 0, level: 0.6 }, 923, ['r&b', 'trap', 'laid-back', 'guitar', 'warm'], -9),
  p('syn-marimba', 'Marimba', 'synth', 'synth', { wave1: 0, wave2: 0, semi2: 24, detune: 0, mix: 0.2, cutoff: 5000, reso: 0, envAmt: 0.2, attack: 0.002, decay: 0.35, sustain: 0, release: 0.3, vibrato: 0, level: 0.65 }, 924, ['pop', 'house', 'laid-back', 'clean', 'short'], -9),
  p('syn-house-stab', 'House Stab', 'synth', 'synth', { wave1: 2, wave2: 3, semi2: 7, detune: 10, mix: 0.4, cutoff: 2200, reso: 0.3, envAmt: 0.6, attack: 0.003, decay: 0.2, sustain: 0.05, release: 0.15, vibrato: 0, level: 0.5 }, 925, ['house', 'electronic', 'bright', 'short'], -10),
  p('syn-choir-ooh', 'Choir Ooh', 'synth', 'synth', { wave1: 1, wave2: 2, semi2: 0, detune: 10, mix: 0.35, cutoff: 1800, reso: 0, envAmt: 0, attack: 0.6, decay: 1.5, sustain: 0.9, release: 1.4, vibrato: 0.35, formant: 0.5, level: 0.6 }, 926, ['soul chop', 'r&b', 'choir', 'soft', 'warm'], -9),
  // Pętle do cięcia (generowane w tonacji i tempie projektu)
  { id: 'loop-soul', name: t('Pętla Soul Keys', 'Soul Keys Loop'), category: 'loop', kind: 'sampler', params: {}, seed: 201, tags: ['soul chop', 'warm', 'dusty', 'vinyl'], loop: 'soul', volume: -6 },
  { id: 'loop-choir', name: t('Pętla Chór', 'Choir Loop'), category: 'loop', kind: 'sampler', params: {}, seed: 202, tags: ['soul chop', 'choir', 'epic'], loop: 'choir', volume: -6 },
  { id: 'loop-strings', name: t('Pętla Smyczki', 'Strings Loop'), category: 'loop', kind: 'sampler', params: {}, seed: 203, tags: ['soul chop', 'strings', 'dark', 'drill'], loop: 'strings', volume: -7 },
  { id: 'loop-lofi', name: t('Pętla Lo-fi Piano', 'Lo-fi Piano Loop'), category: 'loop', kind: 'sampler', params: {}, seed: 204, tags: ['lo-fi', 'laid-back', 'piano', 'dusty'], loop: 'lofi', volume: -6 },
  { id: 'loop-guitar', name: t('Pętla Gitara', 'Guitar Loop'), category: 'loop', kind: 'sampler', params: {}, seed: 205, tags: ['r&b', 'laid-back', 'guitar', 'warm'], loop: 'guitar', volume: -6 },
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
  flute: 'flet',
  brass: 'trąbka dęte',
  pad: 'tło podkład',
  lead: 'melodia solo',
  bass: 'bas',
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

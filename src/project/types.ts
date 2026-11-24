import type { GeneratorKind, Params } from '../instruments/types';

/** Maksymalna długość patternu w krokach (4 takty po 16 kroków). Tablice kroków mają zawsze tę długość. */
export const MAX_STEPS = 64;
export const STEPS_PER_BAR = 16;
export type PatternLength = 16 | 32 | 64;
export const PATTERN_LENGTHS: readonly PatternLength[] = [16, 32, 64];

export const CHANNEL_COLORS = 8;

export interface Channel {
  id: string;
  name: string;
  kind: GeneratorKind;
  params: Params;
  seed: number;
  /** Nuta MIDI dla dźwięków tonalnych (808). */
  note: number;
  /** Głośność w dB (−60…+6). */
  volume: number;
  /** Panorama −1 (lewo) … 1 (prawo). */
  pan: number;
  mute: boolean;
  solo: boolean;
  /** Indeks koloru z palety motywu (0…7). */
  color: number;
}

export interface Pattern {
  id: string;
  name: string;
  length: PatternLength;
  /** Dla każdego kanału: MAX_STEPS wartości; 0 = brak uderzenia, 1…127 = siła uderzenia. */
  steps: Record<string, number[]>;
}

export interface ProjectKey {
  /** 0 = C, 1 = C#, … 11 = B */
  root: number;
  mode: 'minor' | 'major';
}

export interface ProjectDoc {
  version: 1;
  name: string;
  bpm: number;
  /** Swing 0…100 %. */
  swing: number;
  key: ProjectKey;
  channels: Channel[];
  patterns: Pattern[];
  activePatternId: string;
}

export const MIN_BPM = 40;
export const MAX_BPM = 240;
export const DEFAULT_VELOCITY = 100;

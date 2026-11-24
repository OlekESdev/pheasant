import type { GeneratorKind, Params } from '../instruments/types';

/** Maksymalna długość patternu w krokach (4 takty po 16 kroków). Tablice kroków mają zawsze tę długość. */
export const MAX_STEPS = 64;
export const STEPS_PER_BAR = 16;
export type PatternLength = 16 | 32 | 64;
export const PATTERN_LENGTHS: readonly PatternLength[] = [16, 32, 64];

export const CHANNEL_COLORS = 8;

/** Rozdzielczość nut: 12 ticków na krok (szesnastkę). Pozwala na 1/32, 1/64 i triole. */
export const TICKS_PER_STEP = 12;

export interface Note {
  id: string;
  /** Wysokość MIDI (0…127). */
  pitch: number;
  /** Początek w tickach od początku patternu. */
  start: number;
  /** Długość w tickach. */
  length: number;
  /** Siła 1…127. */
  velocity: number;
  /** 808: płynny podjazd wysokości z poprzedniej nuty. */
  slide?: boolean;
}

export type LoopStyle = 'soul' | 'choir' | 'strings' | 'lofi' | 'guitar';

/** Skąd pochodzi dźwięk samplera: wygenerowana pętla (odtwarzalna z seeda) albo plik użytkownika. */
export type SampleSource =
  | { type: 'loop'; style: LoopStyle; seed: number; root: number; mode: 'minor' | 'major'; bpm: number; bars: number }
  | { type: 'import'; id: string; name: string };

export interface Slice {
  /** Początek kawałka jako ułamek długości próbki (0…1). Koniec = początek następnego. */
  start: number;
  /** Przestrojenie kawałka w półtonach. */
  pitch: number;
  reverse: boolean;
}

export interface SamplerSettings {
  source: SampleSource;
  slices: Slice[];
}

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
  /** Tylko dla samplera. */
  sample?: SamplerSettings;
}

export interface Pattern {
  id: string;
  name: string;
  length: PatternLength;
  /** Dla każdego kanału: MAX_STEPS wartości; 0 = brak uderzenia, 1…127 = siła uderzenia. */
  steps: Record<string, number[]>;
  /** Nuty z piano rolla dla każdego kanału. */
  notes: Record<string, Note[]>;
}

export interface ProjectKey {
  /** 0 = C, 1 = C#, … 11 = B */
  root: number;
  mode: 'minor' | 'major';
}

export const PROJECT_VERSION = 2;

export interface ProjectDoc {
  version: 2;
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

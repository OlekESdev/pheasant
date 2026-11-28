import type { VoiceSession } from '../voice/types';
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

// ---------- Mikser ----------

export type GroupId = 'drums' | 'bass' | 'melody' | 'fx';
export const GROUP_IDS: readonly GroupId[] = ['drums', 'bass', 'melody', 'fx'];

/** Ustawienia paska kanału (fader = Channel.volume, panorama = Channel.pan). */
export interface ChannelMix {
  /** Wzmocnienie wejściowe w dB (−24…+24). */
  trim: number;
  /** Filtr górnoprzepustowy w Hz (20 = wyłączony). */
  hpf: number;
  /** EQ w dB (−12…+12): niskie 120 Hz, środek 1 kHz, wysokie 8 kHz. */
  low: number;
  mid: number;
  high: number;
  /** Kompresja 0…1. */
  comp: number;
  /** Saturacja 0…1. */
  sat: number;
  /** Wysyłki 0…1. */
  reverb: number;
  delay: number;
  /** Ściszanie w rytm kicka 0…1. */
  duck: number;
}

export interface BusMix {
  volume: number;
  pan: number;
  mute: boolean;
  low: number;
  mid: number;
  high: number;
  comp: number;
}

export interface MasterMix {
  volume: number;
  low: number;
  mid: number;
  high: number;
  /** Kompresor klejący 0…1. */
  glue: number;
  /** Soft clipper: wejście w dB (0…+6). */
  clip: number;
}

export type DelayTime = '1/8' | '3/16' | '1/4';

export interface FxMix {
  reverbSize: number;
  reverbDamp: number;
  /** Poziom powrotu efektu w dB. */
  reverbReturn: number;
  delayTime: DelayTime;
  delayFeedback: number;
  delayReturn: number;
}

export interface MixerState {
  groups: Record<GroupId, BusMix>;
  master: MasterMix;
  fx: FxMix;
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
  /** Grupa w mikserze. */
  group: GroupId;
  mix: ChannelMix;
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

// ---------- Playlista i automatyzacja ----------

/** Klip patternu na playliście. Czas w krokach (szesnastkach). Dłuższy klip zapętla pattern. */
export interface Clip {
  id: string;
  /** Pattern grany przez klip; pusty w klipie audio. */
  patternId: string;
  /**
   * Klip audio: zamiast patternu gra raz cały dźwięk tego kanału (np. producer tag, wejście, efekt przejścia).
   * Dźwięk idzie przez mikser jak zwykły kanał; koniec klipu ucina dźwięk.
   */
  channelId?: string;
  track: number;
  start: number;
  length: number;
}

export type AutoParam = 'volume' | 'pan' | 'filter' | 'reverb' | 'delay';
export const AUTO_PARAMS: readonly AutoParam[] = ['volume', 'pan', 'filter', 'reverb', 'delay'];

export type MasterAutoParam = 'volume' | 'filter';
export type AutoTarget = { kind: 'channel'; channelId: string; param: AutoParam } | { kind: 'master'; param: MasterAutoParam };

/** Punkt automatyzacji: krok utworu i wartość 0…1. */
export interface AutoPoint {
  step: number;
  value: number;
}

export interface AutoLane {
  id: string;
  target: AutoTarget;
  points: AutoPoint[];
}

export interface Arrangement {
  tracks: number;
  clips: Clip[];
  lanes: AutoLane[];
}

export const MIN_TRACKS = 4;
export const MAX_TRACKS = 32;
/** Najdłuższy utwór: 256 taktów. */
export const MAX_SONG_STEPS = 256 * 16;

export const PROJECT_VERSION = 4;

export interface ProjectDoc {
  version: 4;
  name: string;
  bpm: number;
  /** Swing 0…100 %. */
  swing: number;
  key: ProjectKey;
  channels: Channel[];
  patterns: Pattern[];
  activePatternId: string;
  mixer: MixerState;
  arrangement: Arrangement;
  /** Kosz projektu: usunięte dźwięki i patterny (najnowsze na końcu), do przywrócenia. */
  trash?: TrashItem[];
  /** Voice Studio: nagrania wokalu, klipy i ustawienia obróbki. */
  voice?: VoiceSession;
}

export const MAX_TRASH = 30;

export type TrashItem =
  | {
      kind: 'channel';
      id: string;
      deletedAt: number;
      channel: Channel;
      /** Pozycja na liście dźwięków. */
      index: number;
      steps: Record<string, number[]>;
      notes: Record<string, Note[]>;
      lanes: AutoLane[];
      /** Klipy audio tego dźwięku na playliście. */
      clips?: Clip[];
    }
  | {
      kind: 'pattern';
      id: string;
      deletedAt: number;
      pattern: Pattern;
      index: number;
      clips: Clip[];
    };

export const MIN_BPM = 40;
export const MAX_BPM = 240;
export const DEFAULT_VELOCITY = 100;

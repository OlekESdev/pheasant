// Voice Studio: nagrania wokalu, klipy na osi czasu i ustawienia obróbki. Zapisywane w projekcie (doc.voice).

export type FxId = 'eq' | 'comp' | 'deess' | 'reverb' | 'delay';
export const FX_IDS: readonly FxId[] = ['eq', 'comp', 'deess', 'reverb', 'delay'];
export type ScaleMode = 'major' | 'minor' | 'chromatic';

export interface VoiceTake {
  /** Identyfikator pliku w magazynie próbek (IndexedDB / folder projektu). */
  id: string;
  name: string;
  sampleRate: number;
  /** Długość w próbkach. */
  length: number;
}

export interface VoiceClip {
  id: string;
  takeId: string;
  /** Fragment nagrania (sekundy od początku nagrania). */
  offset: number;
  duration: number;
  /** Pozycja na osi czasu (sekundy od początku utworu). */
  start: number;
  fadeIn: number;
  fadeOut: number;
  /** Głośność klipu w dB. */
  gain: number;
}

export interface VoiceSettings {
  denoise: { on: boolean; amount: number; sensitivity: number };
  gate: { on: boolean; threshold: number; ratio: number; range: number; attack: number; release: number };
  tune: { on: boolean; root: number; mode: ScaleMode; speed: number; humanize: number; formant: number; shift: number };
  order: FxId[];
  eq: { on: boolean; hpf: number; mid: number; midFreq: number; presence: number; air: number };
  comp: { on: boolean; threshold: number; ratio: number; attack: number; release: number; makeup: number };
  deess: { on: boolean; freq: number; threshold: number; amount: number };
  reverb: { on: boolean; mix: number; size: number; damp: number };
  delay: { on: boolean; mix: number; time: number; feedback: number };
  out: { limiter: boolean; ceiling: number; gain: number };
  /** A/B: true = słychać surowy wokal (bez żadnej obróbki). */
  bypass: boolean;
}

export interface VoiceSession {
  takes: VoiceTake[];
  clips: VoiceClip[];
  settings: VoiceSettings;
  /** Głośność wokalu przy odtwarzaniu z bitem i w eksporcie razem z bitem (dB). */
  volume: number;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  denoise: { on: false, amount: 0.6, sensitivity: 0.5 },
  gate: { on: false, threshold: -45, ratio: 4, range: 30, attack: 2, release: 120 },
  tune: { on: false, root: 5, mode: 'minor', speed: 40, humanize: 0.3, formant: 0, shift: 0 },
  order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
  eq: { on: true, hpf: 90, mid: 0, midFreq: 400, presence: 2, air: 2 },
  comp: { on: true, threshold: -20, ratio: 3, attack: 8, release: 120, makeup: 4 },
  deess: { on: false, freq: 6500, threshold: -30, amount: 0.6 },
  reverb: { on: false, mix: 0.18, size: 0.5, damp: 0.5 },
  delay: { on: false, mix: 0.15, time: 0.25, feedback: 0.3 },
  out: { limiter: true, ceiling: -1, gain: 0 },
  bypass: false,
};

export function emptySession(): VoiceSession {
  return { takes: [], clips: [], settings: structuredClone(DEFAULT_VOICE_SETTINGS), volume: 0 };
}

export type PresetId = 'podcast' | 'pop' | 'trap' | 'radio';

/** Presety łańcucha (nie zmieniają tonacji strojenia — ta pochodzi z projektu). */
export const VOICE_PRESETS: Record<PresetId, (s: VoiceSettings) => VoiceSettings> = {
  podcast: (s) => ({
    ...s,
    denoise: { on: true, amount: 0.7, sensitivity: 0.5 },
    gate: { ...s.gate, on: true, threshold: -48, ratio: 3, range: 18 },
    tune: { ...s.tune, on: false },
    order: ['eq', 'deess', 'comp', 'delay', 'reverb'],
    eq: { on: true, hpf: 80, mid: -2, midFreq: 300, presence: 2.5, air: 1 },
    comp: { on: true, threshold: -22, ratio: 3.5, attack: 10, release: 150, makeup: 5 },
    deess: { on: true, freq: 6000, threshold: -32, amount: 0.5 },
    reverb: { ...s.reverb, on: false },
    delay: { ...s.delay, on: false },
    out: { limiter: true, ceiling: -1, gain: 0 },
  }),
  pop: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.5 },
    gate: { ...s.gate, on: false },
    tune: { ...s.tune, on: true, speed: 60, humanize: 0.5, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 100, mid: -1.5, midFreq: 350, presence: 3, air: 4 },
    comp: { on: true, threshold: -20, ratio: 4, attack: 5, release: 100, makeup: 6 },
    deess: { on: true, freq: 7000, threshold: -30, amount: 0.6 },
    reverb: { on: true, mix: 0.2, size: 0.6, damp: 0.45 },
    delay: { on: true, mix: 0.12, time: 0.25, feedback: 0.3 },
    out: { limiter: true, ceiling: -1, gain: 0 },
  }),
  trap: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.5 },
    tune: { ...s.tune, on: true, speed: 0, humanize: 0, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 120, mid: -2, midFreq: 400, presence: 3.5, air: 5 },
    comp: { on: true, threshold: -24, ratio: 5, attack: 3, release: 80, makeup: 7 },
    deess: { on: true, freq: 7500, threshold: -30, amount: 0.7 },
    reverb: { on: true, mix: 0.16, size: 0.45, damp: 0.5 },
    delay: { on: true, mix: 0.2, time: 0.375, feedback: 0.35 },
    out: { limiter: true, ceiling: -1, gain: 1 },
  }),
  radio: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.6 },
    gate: { ...s.gate, on: true, threshold: -45, ratio: 4, range: 24 },
    tune: { ...s.tune, on: false },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 180, mid: 3, midFreq: 1500, presence: 4, air: -2 },
    comp: { on: true, threshold: -28, ratio: 8, attack: 2, release: 60, makeup: 10 },
    deess: { on: true, freq: 6000, threshold: -34, amount: 0.6 },
    reverb: { ...s.reverb, on: false },
    delay: { ...s.delay, on: false },
    out: { limiter: true, ceiling: -0.5, gain: 2 },
  }),
};

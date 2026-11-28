// Voice Studio: nagrania wokalu, klipy na osi czasu i ustawienia obróbki. Zapisywane w projekcie (doc.voice).

export type FxId = 'eq' | 'comp' | 'deess' | 'reverb' | 'delay' | 'sat' | 'filter' | 'lofi' | 'chorus' | 'double' | 'phaser';
export const FX_IDS: readonly FxId[] = ['eq', 'comp', 'deess', 'reverb', 'delay', 'sat', 'filter', 'lofi', 'chorus', 'double', 'phaser'];
/** Efekty, które robią z mono stereo (działają na obu kanałach naraz). */
export const STEREO_FX: readonly FxId[] = ['reverb', 'delay', 'chorus', 'double'];
/** Filtr: 0 = dolnoprzepustowy (ciemno), 1 = górnoprzepustowy (cienko), 2 = pasmowy (telefon/megafon). */
export type FilterMode = 0 | 1 | 2;

/** Pełna kolejność efektów: zapisana kolejność + brakujące (np. nowe efekty w starszych projektach) na końcu, przed pogłosem. */
export function fullOrder(order: readonly FxId[]): FxId[] {
  const out = [...new Set(order.filter((x) => FX_IDS.includes(x)))];
  for (const id of FX_IDS) {
    if (out.includes(id)) continue;
    const rv = out.indexOf('delay');
    if (rv >= 0 && !STEREO_FX.includes(id)) out.splice(rv, 0, id);
    else out.push(id);
  }
  return out;
}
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
  /** Przester / saturacja: ciepło albo agresja. drive w dB, tone w Hz. */
  sat: { on: boolean; drive: number; tone: number; mix: number };
  /** Filtr z rezonansem (telefon, megafon, „spod wody”). */
  filter: { on: boolean; mode: number; freq: number; reso: number; mix: number };
  /** Lo-fi: mniej bitów i niższa częstotliwość = brudny, cyfrowy dźwięk. */
  lofi: { on: boolean; bits: number; rate: number; mix: number };
  /** Chorus: kilka lekko rozstrojonych kopii — szeroki, „błyszczący” głos. */
  chorus: { on: boolean; rate: number; depth: number; mix: number };
  /** Dubel (double): jakby nagrać to samo dwa razy — głos na lewo i prawo. */
  double: { on: boolean; width: number; mix: number };
  /** Phaser: wirujący, psychodeliczny ruch. */
  phaser: { on: boolean; rate: number; depth: number; feedback: number; mix: number };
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
  order: fullOrder(['eq', 'comp', 'deess', 'delay', 'reverb']),
  eq: { on: true, hpf: 90, mid: 0, midFreq: 400, presence: 2, air: 2 },
  comp: { on: true, threshold: -20, ratio: 3, attack: 8, release: 120, makeup: 4 },
  deess: { on: false, freq: 6500, threshold: -30, amount: 0.6 },
  reverb: { on: false, mix: 0.18, size: 0.5, damp: 0.5 },
  delay: { on: false, mix: 0.15, time: 0.25, feedback: 0.3 },
  sat: { on: false, drive: 8, tone: 6000, mix: 0.5 },
  filter: { on: false, mode: 2, freq: 1500, reso: 1.2, mix: 1 },
  lofi: { on: false, bits: 10, rate: 12000, mix: 0.6 },
  chorus: { on: false, rate: 0.8, depth: 3, mix: 0.4 },
  double: { on: false, width: 0.7, mix: 0.5 },
  phaser: { on: false, rate: 0.4, depth: 0.7, feedback: 0.5, mix: 0.5 },
  out: { limiter: true, ceiling: -1, gain: 0 },
  bypass: false,
};

/** Efekty kreatywne wyłączone — punkt wyjścia presetów (preset włącza tylko te, których chce). */
const CREATIVE_OFF = (s: VoiceSettings): VoiceSettings => ({
  ...s,
  sat: { ...s.sat, on: false },
  filter: { ...s.filter, on: false },
  lofi: { ...s.lofi, on: false },
  chorus: { ...s.chorus, on: false },
  double: { ...s.double, on: false },
  phaser: { ...s.phaser, on: false },
});

export function emptySession(): VoiceSession {
  return { takes: [], clips: [], settings: structuredClone(DEFAULT_VOICE_SETTINGS), volume: 0 };
}

export type PresetId =
  | 'podcast' | 'pop' | 'trap' | 'radio'
  | 'clean' | 'rapClean' | 'rapHard' | 'drill' | 'rnb' | 'lofi' | 'adlib' | 'backing' | 'whisper' | 'stadium' | 'phone' | 'deep'
  | 'wide' | 'distorted' | 'megaphone' | 'underwater' | 'tape' | 'psych' | 'robotDirty' | 'dreamy';

/** Presety samego strojenia (Auto-Tune): tylko szybkość, naturalność, barwa i transpozycja — tonacja zostaje. */
export type TunePresetId = 'natural' | 'light' | 'rnb' | 'melodic' | 'hard' | 'robot' | 'deepVoice' | 'highVoice' | 'octDown' | 'octUp' | 'giant' | 'kid';
type TunePatch = Pick<VoiceSettings['tune'], 'on' | 'speed' | 'humanize' | 'formant' | 'shift'>;
export const TUNE_PRESETS: Record<TunePresetId, TunePatch> = {
  natural: { on: true, speed: 140, humanize: 0.8, formant: 0, shift: 0 },
  light: { on: true, speed: 80, humanize: 0.55, formant: 0, shift: 0 },
  rnb: { on: true, speed: 40, humanize: 0.35, formant: 0, shift: 0 },
  melodic: { on: true, speed: 18, humanize: 0.15, formant: 0, shift: 0 },
  hard: { on: true, speed: 5, humanize: 0.05, formant: 0, shift: 0 },
  robot: { on: true, speed: 0, humanize: 0, formant: 0, shift: 0 },
  deepVoice: { on: true, speed: 30, humanize: 0.3, formant: -3, shift: 0 },
  highVoice: { on: true, speed: 30, humanize: 0.3, formant: 3, shift: 0 },
  octDown: { on: true, speed: 20, humanize: 0.2, formant: -2, shift: -12 },
  octUp: { on: true, speed: 20, humanize: 0.2, formant: 2, shift: 12 },
  giant: { on: false, speed: 40, humanize: 0.3, formant: -5, shift: -5 },
  kid: { on: false, speed: 40, humanize: 0.3, formant: 5, shift: 5 },
};

/** Presety łańcucha (nie zmieniają tonacji strojenia — ta pochodzi z projektu). */
const BASE_PRESETS: Record<PresetId, (s: VoiceSettings) => VoiceSettings> = {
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
  clean: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.45 },
    gate: { ...s.gate, on: false },
    tune: { ...s.tune, on: false, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 90, mid: -1, midFreq: 350, presence: 1.5, air: 1.5 },
    comp: { on: true, threshold: -18, ratio: 2.5, attack: 10, release: 140, makeup: 3 },
    deess: { on: true, freq: 6500, threshold: -28, amount: 0.4 },
    reverb: { ...s.reverb, on: false },
    delay: { ...s.delay, on: false },
    out: { limiter: true, ceiling: -1, gain: 0 },
  }),
  rapClean: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.55 },
    gate: { ...s.gate, on: true, threshold: -46, ratio: 3, range: 14 },
    tune: { ...s.tune, on: false, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 110, mid: -3, midFreq: 320, presence: 3.5, air: 2.5 },
    comp: { on: true, threshold: -22, ratio: 4.5, attack: 6, release: 90, makeup: 6 },
    deess: { on: true, freq: 6800, threshold: -30, amount: 0.55 },
    reverb: { on: true, mix: 0.07, size: 0.3, damp: 0.6 },
    delay: { on: true, mix: 0.07, time: 0.25, feedback: 0.2 },
    out: { limiter: true, ceiling: -1, gain: 1 },
  }),
  rapHard: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.6 },
    gate: { ...s.gate, on: true, threshold: -44, ratio: 4, range: 20 },
    tune: { ...s.tune, on: false, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 130, mid: 2.5, midFreq: 1800, presence: 5, air: 2 },
    comp: { on: true, threshold: -28, ratio: 8, attack: 2, release: 60, makeup: 10 },
    deess: { on: true, freq: 7000, threshold: -32, amount: 0.7 },
    reverb: { ...s.reverb, on: false },
    delay: { on: true, mix: 0.06, time: 0.125, feedback: 0.1 },
    out: { limiter: true, ceiling: -0.8, gain: 2 },
  }),
  drill: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.55 },
    gate: { ...s.gate, on: true, threshold: -46, ratio: 3, range: 16 },
    tune: { ...s.tune, on: true, speed: 25, humanize: 0.2, formant: -1, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 100, mid: -3, midFreq: 450, presence: 3, air: 3 },
    comp: { on: true, threshold: -24, ratio: 5, attack: 4, release: 80, makeup: 7 },
    deess: { on: true, freq: 7000, threshold: -30, amount: 0.6 },
    reverb: { on: true, mix: 0.14, size: 0.7, damp: 0.65 },
    delay: { on: true, mix: 0.14, time: 0.317, feedback: 0.3 },
    out: { limiter: true, ceiling: -1, gain: 1 },
  }),
  rnb: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.45 },
    gate: { ...s.gate, on: false },
    tune: { ...s.tune, on: true, speed: 40, humanize: 0.35, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 90, mid: -2, midFreq: 300, presence: 2, air: 5 },
    comp: { on: true, threshold: -20, ratio: 3, attack: 8, release: 140, makeup: 5 },
    deess: { on: true, freq: 7200, threshold: -30, amount: 0.6 },
    reverb: { on: true, mix: 0.26, size: 0.7, damp: 0.4 },
    delay: { on: true, mix: 0.14, time: 0.5, feedback: 0.35 },
    out: { limiter: true, ceiling: -1, gain: 0 },
  }),
  lofi: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: false },
    gate: { ...s.gate, on: false },
    tune: { ...s.tune, on: false, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 220, mid: 3, midFreq: 900, presence: -2, air: -10 },
    comp: { on: true, threshold: -26, ratio: 6, attack: 4, release: 120, makeup: 7 },
    deess: { ...s.deess, on: false },
    reverb: { on: true, mix: 0.18, size: 0.4, damp: 0.9 },
    delay: { on: true, mix: 0.1, time: 0.375, feedback: 0.3 },
    out: { limiter: true, ceiling: -1.5, gain: 0 },
  }),
  adlib: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.5 },
    gate: { ...s.gate, on: true, threshold: -44, ratio: 4, range: 24 },
    tune: { ...s.tune, on: true, speed: 0, humanize: 0, formant: 1, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 250, mid: 2, midFreq: 1400, presence: 4, air: 3 },
    comp: { on: true, threshold: -26, ratio: 6, attack: 3, release: 70, makeup: 6 },
    deess: { on: true, freq: 7500, threshold: -30, amount: 0.6 },
    reverb: { on: true, mix: 0.3, size: 0.75, damp: 0.4 },
    delay: { on: true, mix: 0.35, time: 0.375, feedback: 0.5 },
    out: { limiter: true, ceiling: -1, gain: -3 },
  }),
  backing: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.5 },
    gate: { ...s.gate, on: false },
    tune: { ...s.tune, on: true, speed: 15, humanize: 0.2, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 200, mid: -3, midFreq: 500, presence: -1, air: 6 },
    comp: { on: true, threshold: -26, ratio: 6, attack: 5, release: 120, makeup: 5 },
    deess: { on: true, freq: 7000, threshold: -34, amount: 0.8 },
    reverb: { on: true, mix: 0.4, size: 0.85, damp: 0.35 },
    delay: { on: true, mix: 0.12, time: 0.25, feedback: 0.3 },
    out: { limiter: true, ceiling: -1, gain: -4 },
  }),
  whisper: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.35, sensitivity: 0.3 },
    gate: { ...s.gate, on: false },
    tune: { ...s.tune, on: false, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 160, mid: -2, midFreq: 400, presence: 4, air: 8 },
    comp: { on: true, threshold: -32, ratio: 6, attack: 3, release: 100, makeup: 12 },
    deess: { on: true, freq: 7500, threshold: -34, amount: 0.8 },
    reverb: { on: true, mix: 0.22, size: 0.6, damp: 0.3 },
    delay: { ...s.delay, on: false },
    out: { limiter: true, ceiling: -1, gain: 0 },
  }),
  stadium: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.5 },
    gate: { ...s.gate, on: false },
    tune: { ...s.tune, on: true, speed: 50, humanize: 0.4, formant: 0, shift: 0 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 120, mid: -1, midFreq: 400, presence: 3, air: 4 },
    comp: { on: true, threshold: -22, ratio: 4, attack: 6, release: 110, makeup: 6 },
    deess: { on: true, freq: 7000, threshold: -30, amount: 0.6 },
    reverb: { on: true, mix: 0.45, size: 1, damp: 0.3 },
    delay: { on: true, mix: 0.25, time: 0.5, feedback: 0.45 },
    out: { limiter: true, ceiling: -1, gain: -1 },
  }),
  phone: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: false },
    gate: { ...s.gate, on: true, threshold: -42, ratio: 4, range: 30 },
    tune: { ...s.tune, on: false, formant: 0, shift: 0 },
    order: ['comp', 'eq', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 400, mid: 9, midFreq: 1800, presence: 2, air: -12 },
    comp: { on: true, threshold: -30, ratio: 10, attack: 1, release: 50, makeup: 8 },
    deess: { ...s.deess, on: false },
    reverb: { ...s.reverb, on: false },
    delay: { ...s.delay, on: false },
    out: { limiter: true, ceiling: -2, gain: -2 },
  }),
  deep: (s) => ({
    ...s,
    denoise: { ...s.denoise, on: true, amount: 0.5 },
    gate: { ...s.gate, on: true, threshold: -46, ratio: 3, range: 14 },
    tune: { ...s.tune, on: false, formant: -3, shift: -2 },
    order: ['eq', 'comp', 'deess', 'delay', 'reverb'],
    eq: { on: true, hpf: 70, mid: 2, midFreq: 200, presence: 2, air: 0 },
    comp: { on: true, threshold: -24, ratio: 5, attack: 5, release: 100, makeup: 7 },
    deess: { on: true, freq: 6000, threshold: -30, amount: 0.5 },
    reverb: { on: true, mix: 0.1, size: 0.5, damp: 0.7 },
    delay: { ...s.delay, on: false },
    out: { limiter: true, ceiling: -1, gain: 1 },
  }),
  wide: (s) => ({
    ...BASE_PRESETS.rapClean(s),
    double: { on: true, width: 0.85, mix: 0.55 },
    chorus: { on: true, rate: 0.6, depth: 2.5, mix: 0.2 },
    reverb: { on: true, mix: 0.16, size: 0.55, damp: 0.5 },
  }),
  distorted: (s) => ({
    ...BASE_PRESETS.rapHard(s),
    order: ['eq', 'comp', 'sat', 'filter', 'deess', 'delay', 'reverb'],
    sat: { on: true, drive: 18, tone: 5000, mix: 0.75 },
    filter: { on: true, mode: 1, freq: 250, reso: 0.8, mix: 1 },
  }),
  megaphone: (s) => ({
    ...BASE_PRESETS.rapHard(s),
    order: ['comp', 'filter', 'sat', 'eq', 'deess', 'delay', 'reverb'],
    filter: { on: true, mode: 2, freq: 1800, reso: 2.5, mix: 1 },
    sat: { on: true, drive: 14, tone: 4500, mix: 0.8 },
    eq: { on: true, hpf: 350, mid: 6, midFreq: 1600, presence: 2, air: -12 },
    delay: { on: true, mix: 0.12, time: 0.18, feedback: 0.25 },
  }),
  underwater: (s) => ({
    ...BASE_PRESETS.clean(s),
    filter: { on: true, mode: 0, freq: 600, reso: 3, mix: 1 },
    chorus: { on: true, rate: 0.3, depth: 6, mix: 0.5 },
    reverb: { on: true, mix: 0.35, size: 0.8, damp: 0.9 },
  }),
  tape: (s) => ({
    ...BASE_PRESETS.lofi(s),
    sat: { on: true, drive: 10, tone: 7000, mix: 0.6 },
    lofi: { on: true, bits: 12, rate: 16000, mix: 0.5 },
    chorus: { on: true, rate: 0.25, depth: 1.5, mix: 0.25 },
  }),
  psych: (s) => ({
    ...BASE_PRESETS.pop(s),
    phaser: { on: true, rate: 0.35, depth: 0.85, feedback: 0.6, mix: 0.6 },
    chorus: { on: true, rate: 1.2, depth: 4, mix: 0.35 },
    delay: { on: true, mix: 0.3, time: 0.5, feedback: 0.5 },
    reverb: { on: true, mix: 0.35, size: 0.85, damp: 0.4 },
  }),
  robotDirty: (s) => ({
    ...BASE_PRESETS.trap(s),
    lofi: { on: true, bits: 6, rate: 8000, mix: 0.55 },
    sat: { on: true, drive: 12, tone: 6000, mix: 0.5 },
  }),
  dreamy: (s) => ({
    ...BASE_PRESETS.rnb(s),
    double: { on: true, width: 0.7, mix: 0.4 },
    chorus: { on: true, rate: 0.5, depth: 3.5, mix: 0.35 },
    reverb: { on: true, mix: 0.45, size: 0.95, damp: 0.35 },
    delay: { on: true, mix: 0.25, time: 0.5, feedback: 0.45 },
  }),
};


/** Presety łańcucha: najpierw efekty kreatywne wyłączone, potem ustawienia presetu, na końcu pełna kolejność efektów. */
export const VOICE_PRESETS = Object.fromEntries(
  (Object.keys(BASE_PRESETS) as PresetId[]).map((id) => [
    id,
    (s: VoiceSettings): VoiceSettings => {
      const r = BASE_PRESETS[id](CREATIVE_OFF(s));
      return { ...r, order: fullOrder(r.order) };
    },
  ]),
) as Record<PresetId, (s: VoiceSettings) => VoiceSettings>;

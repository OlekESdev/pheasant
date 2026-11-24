import { getGenerator } from '../instruments/registry';
import { mulberry32 } from '../instruments/dsp/random';
import { defaultParams, resolveParams, type GeneratorKind, type Params } from '../instruments/types';
import { CHANNEL_MIX_RANGES, defaultChannelMix, defaultGroup } from '../mixer/defaults';
import { newId } from './ids';
import {
  CHANNEL_COLORS,
  DEFAULT_VELOCITY,
  MAX_BPM,
  MAX_STEPS,
  MIN_BPM,
  TICKS_PER_STEP,
  type BusMix,
  type Channel,
  type ChannelMix,
  type FxMix,
  type GroupId,
  type MasterMix,
  type Note,
  type PatternLength,
  type ProjectDoc,
  type ProjectKey,
  type SamplerSettings,
  type Slice,
} from './types';

/**
 * Każda zmiana projektu to komenda: czysta funkcja stary dokument → nowy dokument.
 * Dzięki temu cofanie (undo) i ponawianie (redo) działa dla wszystkiego.
 */
export interface Command {
  /** Krótki opis po polsku (np. do historii). */
  label: string;
  /** Komendy z tym samym kluczem wykonane tuż po sobie łączą się w jeden krok cofania (np. kręcenie pokrętłem). */
  mergeKey?: string;
  apply(doc: ProjectDoc): ProjectDoc;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function mapChannel(doc: ProjectDoc, id: string, fn: (c: Channel) => Channel): ProjectDoc {
  let changed = false;
  const channels = doc.channels.map((c) => {
    if (c.id !== id) return c;
    changed = true;
    return fn(c);
  });
  return changed ? { ...doc, channels } : doc;
}

function mapActivePatternSteps(doc: ProjectDoc, channelId: string, fn: (steps: number[]) => number[]): ProjectDoc {
  const patterns = doc.patterns.map((p) => {
    if (p.id !== doc.activePatternId) return p;
    const current = p.steps[channelId] ?? new Array<number>(MAX_STEPS).fill(0);
    return { ...p, steps: { ...p.steps, [channelId]: fn([...current]) } };
  });
  return { ...doc, patterns };
}

export const setStep = (channelId: string, step: number, velocity: number, mergeKey?: string): Command => ({
  label: velocity > 0 ? 'Dodanie uderzenia' : 'Usunięcie uderzenia',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) =>
    step < 0 || step >= MAX_STEPS
      ? doc
      : mapActivePatternSteps(doc, channelId, (s) => {
          s[step] = clamp(Math.round(velocity), 0, 127);
          return s;
        }),
});

export const toggleStep = (channelId: string, step: number): Command => ({
  label: 'Przełączenie kroku',
  apply: (doc) => {
    const pattern = doc.patterns.find((p) => p.id === doc.activePatternId);
    const on = (pattern?.steps[channelId]?.[step] ?? 0) > 0;
    return setStep(channelId, step, on ? 0 : DEFAULT_VELOCITY).apply(doc);
  },
});

export const clearChannelSteps = (channelId: string): Command => ({
  label: 'Wyczyszczenie kanału',
  apply: (doc) => mapActivePatternSteps(doc, channelId, (s) => s.map(() => 0)),
});

export const setChannelParam = (channelId: string, paramId: string, value: number): Command => ({
  label: 'Zmiana pokrętła',
  mergeKey: `param:${channelId}:${paramId}`,
  apply: (doc) =>
    mapChannel(doc, channelId, (c) => {
      const params = resolveParams(getGenerator(c.kind).params, { ...c.params, [paramId]: value });
      return { ...c, params };
    }),
});

export type ChannelProps = Partial<Pick<Channel, 'name' | 'volume' | 'pan' | 'mute' | 'solo' | 'note' | 'color'>>;

export const setChannelProps = (channelId: string, props: ChannelProps, mergeKey?: string): Command => ({
  label: 'Zmiana kanału',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) =>
    mapChannel(doc, channelId, (c) => {
      const next = { ...c, ...props };
      next.volume = clamp(next.volume, -60, 6);
      next.pan = clamp(next.pan, -1, 1);
      next.note = clamp(Math.round(next.note), 12, 72);
      next.name = next.name.trim().slice(0, 40) || c.name;
      next.color = ((Math.round(next.color) % CHANNEL_COLORS) + CHANNEL_COLORS) % CHANNEL_COLORS;
      return next;
    }),
});

/** „Wariant”: nowy seed i wylosowane pokrętła w pobliżu obecnych. */
export const randomizeChannel = (channelId: string, seed: number): Command => ({
  label: 'Nowy wariant dźwięku',
  apply: (doc) =>
    mapChannel(doc, channelId, (c) => {
      const params = getGenerator(c.kind).randomize(mulberry32(seed), c.params);
      return { ...c, seed, params };
    }),
});

export interface NewChannelInput {
  name: string;
  kind: GeneratorKind;
  params?: Params;
  seed?: number;
  note?: number;
  volume?: number;
  sample?: SamplerSettings;
  /** Tagi presetu (np. „bass” kieruje syntezator do grupy 808/Bass). */
  tags?: readonly string[];
  group?: GroupId;
}

export function makeChannel(input: NewChannelInput, color: number, id = newId('ch')): Channel {
  const gen = getGenerator(input.kind);
  const group = input.group ?? defaultGroup(input.kind, input.tags ?? []);
  return {
    id,
    name: input.name,
    kind: input.kind,
    params: resolveParams(gen.params, input.params ?? defaultParams(gen.params)),
    seed: input.seed ?? 1,
    note: input.note ?? 29,
    volume: input.volume ?? -6,
    pan: 0,
    mute: false,
    solo: false,
    color: color % CHANNEL_COLORS,
    ...(input.sample ? { sample: input.sample } : {}),
    group,
    mix: defaultChannelMix(input.kind, group),
  };
}

export const addChannel = (input: NewChannelInput, id = newId('ch')): Command => ({
  label: 'Dodanie dźwięku',
  apply: (doc) => {
    const channel = makeChannel(input, doc.channels.length, id);
    const patterns = doc.patterns.map((p) => ({
      ...p,
      steps: { ...p.steps, [id]: new Array<number>(MAX_STEPS).fill(0) },
      notes: { ...p.notes, [id]: [] },
    }));
    return { ...doc, channels: [...doc.channels, channel], patterns };
  },
});

export const removeChannel = (channelId: string): Command => ({
  label: 'Usunięcie dźwięku',
  apply: (doc) => {
    if (!doc.channels.some((c) => c.id === channelId)) return doc;
    const patterns = doc.patterns.map((p) => {
      const steps = { ...p.steps };
      delete steps[channelId];
      const notes = { ...p.notes };
      delete notes[channelId];
      return { ...p, steps, notes };
    });
    return { ...doc, channels: doc.channels.filter((c) => c.id !== channelId), patterns };
  },
});

export const moveChannel = (channelId: string, delta: number): Command => ({
  label: 'Przesunięcie dźwięku',
  apply: (doc) => {
    const i = doc.channels.findIndex((c) => c.id === channelId);
    const j = clamp(i + delta, 0, doc.channels.length - 1);
    if (i < 0 || i === j) return doc;
    const channels = [...doc.channels];
    const [c] = channels.splice(i, 1);
    channels.splice(j, 0, c!);
    return { ...doc, channels };
  },
});

export const setBpm = (bpm: number): Command => ({
  label: 'Zmiana tempa',
  mergeKey: 'bpm',
  apply: (doc) => ({ ...doc, bpm: Math.round(clamp(bpm, MIN_BPM, MAX_BPM) * 10) / 10 }),
});

export const setSwing = (swing: number): Command => ({
  label: 'Zmiana swingu',
  mergeKey: 'swing',
  apply: (doc) => ({ ...doc, swing: clamp(Math.round(swing), 0, 100) }),
});

export const setPatternLength = (length: PatternLength): Command => ({
  label: 'Zmiana długości patternu',
  apply: (doc) => ({
    ...doc,
    patterns: doc.patterns.map((p) => (p.id === doc.activePatternId ? { ...p, length } : p)),
  }),
});

/** Kopiuje pierwszy takt na pozostałe takty patternu. */
export const copyFirstBarToAll = (channelId?: string): Command => ({
  label: 'Powielenie pierwszego taktu',
  apply: (doc) => {
    const pattern = doc.patterns.find((p) => p.id === doc.activePatternId);
    if (!pattern) return doc;
    const ids = channelId ? [channelId] : doc.channels.map((c) => c.id);
    let next = doc;
    for (const id of ids) {
      next = mapActivePatternSteps(next, id, (s) => s.map((v, i) => (i < 16 ? v : i < pattern.length ? (s[i % 16] ?? 0) : v)));
    }
    return next;
  },
});

// ---------- Nuty (piano roll) ----------

const MAX_TICK = MAX_STEPS * TICKS_PER_STEP;

function cleanNote(n: Note): Note {
  const length = Math.max(1, Math.min(MAX_TICK, Math.round(n.length)));
  const start = Math.max(0, Math.min(MAX_TICK - 1, Math.round(n.start)));
  const out: Note = {
    id: n.id,
    pitch: Math.max(0, Math.min(127, Math.round(n.pitch))),
    start,
    length: Math.min(length, MAX_TICK - start),
    velocity: Math.max(1, Math.min(127, Math.round(n.velocity))),
  };
  if (n.slide) out.slide = true;
  return out;
}

function mapActivePatternNotes(doc: ProjectDoc, channelId: string, fn: (notes: Note[]) => Note[]): ProjectDoc {
  if (!doc.channels.some((c) => c.id === channelId)) return doc;
  const patterns = doc.patterns.map((p) => {
    if (p.id !== doc.activePatternId) return p;
    const current = p.notes[channelId] ?? [];
    const next = fn(current).map(cleanNote).sort((a, b) => a.start - b.start || a.pitch - b.pitch);
    return { ...p, notes: { ...p.notes, [channelId]: next } };
  });
  return { ...doc, patterns };
}

export const addNotes = (channelId: string, notes: Note[], mergeKey?: string): Command => ({
  label: notes.length > 1 ? 'Dodanie nut' : 'Dodanie nuty',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => (notes.length === 0 ? doc : mapActivePatternNotes(doc, channelId, (cur) => [...cur, ...notes])),
});

/** Podmienia nuty o tych samych id (przesuwanie, zmiana długości, glide). */
export const updateNotes = (channelId: string, notes: Note[], mergeKey?: string): Command => ({
  label: 'Zmiana nut',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => {
    if (notes.length === 0) return doc;
    const byId = new Map(notes.map((n) => [n.id, n]));
    return mapActivePatternNotes(doc, channelId, (cur) => cur.map((n) => byId.get(n.id) ?? n));
  },
});

export const removeNotes = (channelId: string, ids: string[]): Command => ({
  label: ids.length > 1 ? 'Usunięcie nut' : 'Usunięcie nuty',
  apply: (doc) => {
    if (ids.length === 0) return doc;
    const set = new Set(ids);
    return mapActivePatternNotes(doc, channelId, (cur) => cur.filter((n) => !set.has(n.id)));
  },
});

export const replaceNotes = (channelId: string, notes: Note[], label = 'Zmiana nut'): Command => ({
  label,
  apply: (doc) => mapActivePatternNotes(doc, channelId, () => notes),
});

export const setKey = (key: ProjectKey): Command => ({
  label: 'Zmiana tonacji',
  apply: (doc) => ({ ...doc, key: { root: ((Math.round(key.root) % 12) + 12) % 12, mode: key.mode } }),
});

// ---------- Sampler ----------

function cleanSlices(slices: Slice[]): Slice[] {
  const sorted = slices
    .map((s) => ({ start: Math.max(0, Math.min(0.999, s.start)), pitch: Math.max(-24, Math.min(24, Math.round(s.pitch))), reverse: !!s.reverse }))
    .sort((a, b) => a.start - b.start);
  const out: Slice[] = [];
  for (const s of sorted) if (!out.length || s.start - out[out.length - 1]!.start > 0.001) out.push(s);
  if (!out.length || out[0]!.start > 0) out.unshift({ start: 0, pitch: 0, reverse: false });
  return out.slice(0, 64);
}

export const setSample = (channelId: string, sample: SamplerSettings): Command => ({
  label: 'Zmiana próbki',
  apply: (doc) => mapChannel(doc, channelId, (c) => ({ ...c, sample: { source: sample.source, slices: cleanSlices(sample.slices) } })),
});

export const setSlices = (channelId: string, slices: Slice[], label = 'Pocięcie próbki'): Command => ({
  label,
  apply: (doc) => mapChannel(doc, channelId, (c) => (c.sample ? { ...c, sample: { ...c.sample, slices: cleanSlices(slices) } } : c)),
});

export const updateSlice = (channelId: string, index: number, patch: Partial<Slice>, mergeKey?: string): Command => ({
  label: 'Zmiana kawałka',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) =>
    mapChannel(doc, channelId, (c) => {
      if (!c.sample || !c.sample.slices[index]) return c;
      const slices = c.sample.slices.map((s, i) => (i === index ? { ...s, ...patch } : s));
      return { ...c, sample: { ...c.sample, slices: cleanSlices(slices) } };
    }),
});

// ---------- Mikser ----------

function clampMix<T extends object>(patch: Partial<T>, ranges: Partial<Record<keyof T, [number, number]>>): Partial<T> {
  const out: Partial<T> = { ...patch };
  for (const k of Object.keys(out) as (keyof T)[]) {
    const v = out[k];
    const r = ranges[k];
    if (typeof v === 'number' && r) (out as Record<keyof T, unknown>)[k] = clamp(v, r[0], r[1]);
  }
  return out;
}

export const setChannelMix = (channelId: string, patch: Partial<ChannelMix>, mergeKey?: string): Command => ({
  label: 'Zmiana w mikserze',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => mapChannel(doc, channelId, (c) => ({ ...c, mix: { ...c.mix, ...clampMix<ChannelMix>(patch, CHANNEL_MIX_RANGES) } })),
});

export const setChannelGroup = (channelId: string, group: GroupId): Command => ({
  label: 'Zmiana grupy',
  apply: (doc) => mapChannel(doc, channelId, (c) => ({ ...c, group })),
});

const BUS_RANGES: Partial<Record<keyof BusMix, [number, number]>> = {
  volume: [-60, 6],
  pan: [-1, 1],
  low: [-12, 12],
  mid: [-12, 12],
  high: [-12, 12],
  comp: [0, 1],
};

export const setGroupMix = (group: GroupId, patch: Partial<BusMix>, mergeKey?: string): Command => ({
  label: 'Zmiana grupy w mikserze',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => ({
    ...doc,
    mixer: { ...doc.mixer, groups: { ...doc.mixer.groups, [group]: { ...doc.mixer.groups[group], ...clampMix<BusMix>(patch, BUS_RANGES) } } },
  }),
});

const MASTER_RANGES: Partial<Record<keyof MasterMix, [number, number]>> = {
  volume: [-60, 6],
  low: [-12, 12],
  mid: [-12, 12],
  high: [-12, 12],
  glue: [0, 1],
  clip: [0, 6],
};

export const setMasterMix = (patch: Partial<MasterMix>, mergeKey?: string): Command => ({
  label: 'Zmiana mastera',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => ({ ...doc, mixer: { ...doc.mixer, master: { ...doc.mixer.master, ...clampMix<MasterMix>(patch, MASTER_RANGES) } } }),
});

const FX_RANGES: Partial<Record<keyof FxMix, [number, number]>> = {
  reverbSize: [0, 1],
  reverbDamp: [0, 1],
  reverbReturn: [-60, 6],
  delayFeedback: [0, 0.9],
  delayReturn: [-60, 6],
};

export const setFxMix = (patch: Partial<FxMix>, mergeKey?: string): Command => ({
  label: 'Zmiana efektów',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => ({ ...doc, mixer: { ...doc.mixer, fx: { ...doc.mixer.fx, ...clampMix<FxMix>(patch, FX_RANGES) } } }),
});

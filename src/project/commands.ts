import { getGenerator } from '../instruments/registry';
import { mulberry32 } from '../instruments/dsp/random';
import { defaultParams, resolveParams, type GeneratorKind, type Params } from '../instruments/types';
import { newId } from './ids';
import {
  CHANNEL_COLORS,
  DEFAULT_VELOCITY,
  MAX_BPM,
  MAX_STEPS,
  MIN_BPM,
  type Channel,
  type PatternLength,
  type ProjectDoc,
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
}

export function makeChannel(input: NewChannelInput, color: number, id = newId('ch')): Channel {
  const gen = getGenerator(input.kind);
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
  };
}

export const addChannel = (input: NewChannelInput, id = newId('ch')): Command => ({
  label: 'Dodanie dźwięku',
  apply: (doc) => {
    const channel = makeChannel(input, doc.channels.length, id);
    const patterns = doc.patterns.map((p) => ({ ...p, steps: { ...p.steps, [id]: new Array<number>(MAX_STEPS).fill(0) } }));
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
      return { ...p, steps };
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

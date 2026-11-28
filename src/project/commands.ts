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
  MAX_SONG_STEPS,
  MAX_TRACKS,
  MIN_TRACKS,
  MAX_TRASH,
  type TrashItem,
  type AutoLane,
  type AutoPoint,
  type AutoTarget,
  type BusMix,
  type Channel,
  type Clip,
  type ChannelMix,
  type FxMix,
  type GroupId,
  type MasterMix,
  type Note,
  type Pattern,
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

function pushTrash(doc: ProjectDoc, item: TrashItem): TrashItem[] {
  return [...(doc.trash ?? []), item].slice(-MAX_TRASH);
}

export const removeChannel = (channelId: string, now = Date.now()): Command => ({
  label: 'Usunięcie dźwięku',
  apply: (doc) => {
    const index = doc.channels.findIndex((c) => c.id === channelId);
    if (index < 0) return doc;
    const item: TrashItem = {
      kind: 'channel',
      id: `trash-${channelId}-${now}`,
      deletedAt: now,
      channel: doc.channels[index]!,
      index,
      steps: Object.fromEntries(doc.patterns.map((p) => [p.id, p.steps[channelId] ?? []])),
      notes: Object.fromEntries(doc.patterns.map((p) => [p.id, p.notes[channelId] ?? []])),
      lanes: doc.arrangement.lanes.filter((l) => l.target.kind === 'channel' && l.target.channelId === channelId),
      ...(doc.arrangement.clips.some((c) => c.channelId === channelId) ? { clips: doc.arrangement.clips.filter((c) => c.channelId === channelId) } : {}),
    };
    const patterns = doc.patterns.map((p) => {
      const steps = { ...p.steps };
      delete steps[channelId];
      const notes = { ...p.notes };
      delete notes[channelId];
      return { ...p, steps, notes };
    });
    const lanes = doc.arrangement.lanes.filter((l) => !(l.target.kind === 'channel' && l.target.channelId === channelId));
    const clips = doc.arrangement.clips.filter((c) => c.channelId !== channelId);
    return { ...doc, channels: doc.channels.filter((c) => c.id !== channelId), patterns, arrangement: { ...doc.arrangement, lanes, clips }, trash: pushTrash(doc, item) };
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

// ---------- Patterny ----------

function emptyPattern(doc: ProjectDoc, id: string, name: string, length: PatternLength): Pattern {
  return {
    id,
    name,
    length,
    steps: Object.fromEntries(doc.channels.map((c) => [c.id, new Array<number>(MAX_STEPS).fill(0)])),
    notes: Object.fromEntries(doc.channels.map((c) => [c.id, []])),
  };
}

/** Następna wolna nazwa „Pattern N”. */
export function nextPatternName(doc: ProjectDoc): string {
  let n = doc.patterns.length + 1;
  const names = new Set(doc.patterns.map((p) => p.name));
  while (names.has(`Pattern ${n}`)) n++;
  return `Pattern ${n}`;
}

export const addPattern = (id = newId('pat'), name?: string): Command => ({
  label: 'Nowy pattern',
  apply: (doc) => {
    const active = doc.patterns.find((p) => p.id === doc.activePatternId);
    const pattern = emptyPattern(doc, id, name ?? nextPatternName(doc), active?.length ?? 16);
    return { ...doc, patterns: [...doc.patterns, pattern], activePatternId: id };
  },
});

export const duplicatePattern = (sourceId: string, id = newId('pat')): Command => ({
  label: 'Kopia patternu',
  apply: (doc) => {
    const src = doc.patterns.find((p) => p.id === sourceId);
    if (!src) return doc;
    const copy: Pattern = {
      ...src,
      id,
      name: `${src.name} (kopia)`.slice(0, 40),
      steps: Object.fromEntries(Object.entries(src.steps).map(([k, v]) => [k, [...v]])),
      notes: Object.fromEntries(Object.entries(src.notes).map(([k, v]) => [k, v.map((n) => ({ ...n, id: newId('n') }))])),
    };
    const i = doc.patterns.indexOf(src);
    const patterns = [...doc.patterns.slice(0, i + 1), copy, ...doc.patterns.slice(i + 1)];
    return { ...doc, patterns, activePatternId: id };
  },
});

export const renamePattern = (id: string, name: string): Command => ({
  label: 'Zmiana nazwy patternu',
  apply: (doc) => {
    const clean = name.trim().slice(0, 40);
    if (!clean) return doc;
    return { ...doc, patterns: doc.patterns.map((p) => (p.id === id ? { ...p, name: clean } : p)) };
  },
});

export const removePattern = (id: string, now = Date.now()): Command => ({
  label: 'Usunięcie patternu',
  apply: (doc) => {
    if (doc.patterns.length <= 1 || !doc.patterns.some((p) => p.id === id)) return doc;
    const i = doc.patterns.findIndex((p) => p.id === id);
    const patterns = doc.patterns.filter((p) => p.id !== id);
    const activePatternId = doc.activePatternId === id ? patterns[Math.max(0, i - 1)]!.id : doc.activePatternId;
    const removed = doc.arrangement.clips.filter((c) => c.patternId === id);
    const clips = doc.arrangement.clips.filter((c) => c.patternId !== id);
    const item: TrashItem = { kind: 'pattern', id: `trash-${id}-${now}`, deletedAt: now, pattern: doc.patterns[i]!, index: i, clips: removed };
    return { ...doc, patterns, activePatternId, arrangement: { ...doc.arrangement, clips }, trash: pushTrash(doc, item) };
  },
});

/** Przywraca element z kosza projektu (dźwięk z kratkami, nutami i automatyką albo pattern z klipami). */
export const restoreFromTrash = (trashId: string): Command => ({
  label: 'Przywrócenie z kosza',
  apply: (doc) => {
    const item = (doc.trash ?? []).find((t) => t.id === trashId);
    if (!item) return doc;
    const trash = (doc.trash ?? []).filter((t) => t.id !== trashId);
    if (item.kind === 'channel') {
      const taken = new Set(doc.channels.map((c) => c.id));
      const id = taken.has(item.channel.id) ? newId('ch') : item.channel.id;
      const channel = { ...item.channel, id };
      const channels = [...doc.channels];
      channels.splice(Math.min(item.index, channels.length), 0, channel);
      const patterns = doc.patterns.map((p) => ({
        ...p,
        steps: { ...p.steps, [id]: item.steps[p.id]?.length ? [...item.steps[p.id]!] : new Array<number>(MAX_STEPS).fill(0) },
        notes: { ...p.notes, [id]: item.notes[p.id] ?? [] },
      }));
      const lanes = [...doc.arrangement.lanes, ...item.lanes.map((l) => ({ ...l, target: { ...l.target, channelId: id } as AutoTarget }))];
      const clips = [...doc.arrangement.clips, ...(item.clips ?? []).map((c) => ({ ...c, channelId: id, track: Math.min(c.track, doc.arrangement.tracks - 1) }))];
      return { ...doc, channels, patterns, arrangement: { ...doc.arrangement, lanes, clips }, trash };
    }
    const taken = new Set(doc.patterns.map((p) => p.id));
    const pid = taken.has(item.pattern.id) ? newId('pat') : item.pattern.id;
    const ids = new Set(doc.channels.map((c) => c.id));
    const pattern: Pattern = {
      ...item.pattern,
      id: pid,
      steps: Object.fromEntries([...ids].map((c) => [c, item.pattern.steps[c] ?? new Array<number>(MAX_STEPS).fill(0)])),
      notes: Object.fromEntries([...ids].map((c) => [c, item.pattern.notes[c] ?? []])),
    };
    const patterns = [...doc.patterns];
    patterns.splice(Math.min(item.index, patterns.length), 0, pattern);
    const clips = [...doc.arrangement.clips, ...item.clips.map((c) => ({ ...c, patternId: pid }))];
    return { ...doc, patterns, arrangement: { ...doc.arrangement, clips }, trash };
  },
});

export const emptyTrashItem = (trashId: string): Command => ({
  label: 'Usunięcie z kosza',
  apply: (doc) => ({ ...doc, trash: (doc.trash ?? []).filter((t) => t.id !== trashId) }),
});

// ---------- Playlista ----------

function cleanClip(c: Clip, doc: ProjectDoc): Clip {
  const start = Math.max(0, Math.min(MAX_SONG_STEPS - 1, Math.round(c.start)));
  return {
    id: c.id,
    patternId: c.channelId ? '' : c.patternId,
    ...(c.channelId ? { channelId: c.channelId } : {}),
    track: Math.max(0, Math.min(doc.arrangement.tracks - 1, Math.round(c.track))),
    start,
    length: Math.max(1, Math.min(MAX_SONG_STEPS - start, Math.round(c.length))),
  };
}

function mapArrangement(doc: ProjectDoc, fn: (a: ProjectDoc['arrangement']) => ProjectDoc['arrangement']): ProjectDoc {
  return { ...doc, arrangement: fn(doc.arrangement) };
}

export const addClip = (clip: Clip, mergeKey?: string): Command => ({
  label: 'Dodanie klipu',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) =>
    (clip.channelId ? doc.channels.some((c) => c.id === clip.channelId) : doc.patterns.some((p) => p.id === clip.patternId))
      ? mapArrangement(doc, (a) => ({ ...a, clips: [...a.clips, cleanClip(clip, doc)] }))
      : doc,
});

/** Pętla w tle: nowy dźwięk + klipy ułożone jeden za drugim na wolnej ścieżce, od początku do końca utworu. */
export const addBackgroundLoop = (input: NewChannelInput, loopSteps: number, minSteps = 64, channelId = newId('ch')): Command => ({
  label: 'Pętla w tle na cały utwór',
  apply: (doc) => {
    let next = addChannel(input, channelId).apply(doc);
    const end = doc.arrangement.clips.reduce((m, c) => Math.max(m, c.start + c.length), 0);
    const cover = Math.max(minSteps, Math.ceil(end / 16) * 16);
    const track = Math.min(doc.arrangement.tracks - 1, doc.arrangement.clips.reduce((m, c) => Math.max(m, c.track + 1), 0));
    for (let start = 0; start < cover; start += loopSteps) {
      next = addClip({ id: newId('clip'), patternId: '', channelId, track, start, length: loopSteps }).apply(next);
    }
    return next;
  },
});

/** Pętla w patternie: nowy dźwięk z całą pętlą (bez cięcia), uderzany na początku patternu i co długość pętli. */
export const addLoopToPattern = (input: NewChannelInput, loopSteps: number, channelId = newId('ch')): Command => ({
  label: 'Pętla w patternie',
  apply: (doc) => {
    let next = addChannel(input, channelId).apply(doc);
    const pattern = next.patterns.find((p) => p.id === next.activePatternId);
    if (!pattern) return next;
    for (let step = 0; step < pattern.length; step += Math.max(1, loopSteps)) next = setStep(channelId, step, 100).apply(next);
    return next;
  },
});

export const updateClips = (clips: Clip[], mergeKey?: string): Command => ({
  label: 'Zmiana klipów',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => {
    const byId = new Map(clips.map((c) => [c.id, cleanClip(c, doc)]));
    return mapArrangement(doc, (a) => ({ ...a, clips: a.clips.map((c) => byId.get(c.id) ?? c) }));
  },
});

export const removeClips = (ids: string[]): Command => ({
  label: 'Usunięcie klipów',
  apply: (doc) => {
    const set = new Set(ids);
    return mapArrangement(doc, (a) => ({ ...a, clips: a.clips.filter((c) => !set.has(c.id)) }));
  },
});

export const setTrackCount = (tracks: number): Command => ({
  label: 'Liczba ścieżek',
  apply: (doc) => {
    const n = Math.max(MIN_TRACKS, Math.min(MAX_TRACKS, Math.round(tracks)));
    const used = doc.arrangement.clips.reduce((m, c) => Math.max(m, c.track + 1), 0);
    return mapArrangement(doc, (a) => ({ ...a, tracks: Math.max(n, used) }));
  },
});

// ---------- Automatyzacja ----------

function cleanPoints(points: AutoPoint[]): AutoPoint[] {
  const sorted = points
    .map((p) => ({ step: Math.max(0, Math.min(MAX_SONG_STEPS, Math.round(p.step * 4) / 4)), value: Math.max(0, Math.min(1, p.value)) }))
    .sort((a, b) => a.step - b.step);
  const out: AutoPoint[] = [];
  for (const p of sorted) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.step - p.step) < 1e-6) out[out.length - 1] = p;
    else out.push(p);
  }
  return out.slice(0, 2000);
}

export const addLane = (target: AutoTarget, id = newId('lane')): Command => ({
  label: 'Nowa automatyzacja',
  apply: (doc) => {
    if (target.kind === 'channel' && !doc.channels.some((c) => c.id === target.channelId)) return doc;
    const lane: AutoLane = { id, target, points: [] };
    return mapArrangement(doc, (a) => ({ ...a, lanes: [...a.lanes, lane] }));
  },
});

export const setLaneTarget = (laneId: string, target: AutoTarget): Command => ({
  label: 'Zmiana celu automatyzacji',
  apply: (doc) => mapArrangement(doc, (a) => ({ ...a, lanes: a.lanes.map((l) => (l.id === laneId ? { ...l, target } : l)) })),
});

export const setLanePoints = (laneId: string, points: AutoPoint[], mergeKey?: string): Command => ({
  label: 'Zmiana automatyzacji',
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => mapArrangement(doc, (a) => ({ ...a, lanes: a.lanes.map((l) => (l.id === laneId ? { ...l, points: cleanPoints(points) } : l)) })),
});

export const removeLane = (laneId: string): Command => ({
  label: 'Usunięcie automatyzacji',
  apply: (doc) => mapArrangement(doc, (a) => ({ ...a, lanes: a.lanes.filter((l) => l.id !== laneId) })),
});

// ---------- Płynne przejścia ----------

export type TransitionKind = 'fadeIn' | 'fadeOut' | 'filterIn' | 'filterOut' | 'stop' | 'dip';
export const TRANSITION_KINDS: readonly TransitionKind[] = ['fadeIn', 'fadeOut', 'filterIn', 'filterOut', 'stop', 'dip'];

/**
 * Punkty przejścia wokół granicy `at` (krok utworu), długość `len` kroków.
 * Wartości 1 = neutralnie (pełna głośność / otwarty filtr), więc poza przejściem nic się nie zmienia.
 */
export function transitionPoints(kind: TransitionKind, at: number, len: number): { param: 'volume' | 'filter'; points: AutoPoint[] } {
  const q = 0.25;
  const a = Math.max(0, at - len);
  switch (kind) {
    case 'fadeIn': // pojawia się od ciszy
      return { param: 'volume', points: [...(at > 0 ? [{ step: at - q, value: 1 }] : []), { step: at, value: 0 }, { step: at + len, value: 1 }] };
    case 'fadeOut': // gaśnie do ciszy i wraca w granicy
      return { param: 'volume', points: [{ step: a, value: 1 }, { step: at - q, value: 0 }, { step: at, value: 1 }] };
    case 'filterIn': // zamulony dźwięk powoli się otwiera
      return { param: 'filter', points: [...(at > 0 ? [{ step: at - q, value: 1 }] : []), { step: at, value: 0.3 }, { step: at + len, value: 1 }] };
    case 'filterOut': // dźwięk się zamula przed wejściem, potem nagle pełny
      return { param: 'filter', points: [{ step: a, value: 1 }, { step: at - q, value: 0.3 }, { step: at, value: 1 }] };
    case 'stop': // krótka cisza tuż przed wejściem (ostatnia ćwierćnuta)
      return { param: 'volume', points: [{ step: Math.max(0, at - 4 - q), value: 1 }, { step: Math.max(0, at - 4), value: 0 }, { step: at - q, value: 0 }, { step: at, value: 1 }] };
    case 'dip': // przyciszenie wokół granicy, potem powrót
    default:
      return { param: 'volume', points: [{ step: a, value: 1 }, { step: at, value: 0.45 }, { step: at + len, value: 1 }] };
  }
}

/** Dodaje płynne przejście na linii automatyzacji mastera (tworzy ją, jeśli trzeba). Zastępuje stare punkty w tym zakresie. */
export const addTransition = (kind: TransitionKind, at: number, len: number, laneId = newId('lane')): Command => ({
  label: 'Płynne przejście',
  apply: (doc) => {
    const { param, points } = transitionPoints(kind, Math.max(0, Math.round(at)), Math.max(4, Math.round(len)));
    const lo = points[0]!.step;
    const hi = points[points.length - 1]!.step;
    const existing = doc.arrangement.lanes.find((l) => l.target.kind === 'master' && l.target.param === param);
    if (existing) {
      const kept = existing.points.filter((p) => p.step < lo || p.step > hi);
      return mapArrangement(doc, (ar) => ({ ...ar, lanes: ar.lanes.map((l) => (l.id === existing.id ? { ...l, points: cleanPoints([...kept, ...points]) } : l)) }));
    }
    const lane: AutoLane = { id: laneId, target: { kind: 'master', param }, points: cleanPoints(points) };
    return mapArrangement(doc, (ar) => ({ ...ar, lanes: [...ar.lanes, lane] }));
  },
});

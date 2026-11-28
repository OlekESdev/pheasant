import { validateVoice } from '../voice/validate';
import { GENERATORS } from '../instruments/registry';
import { resolveParams, type GeneratorKind } from '../instruments/types';
import { CHANNEL_MIX_RANGES, defaultChannelMix, defaultGroup, defaultMixer } from '../mixer/defaults';
import {
  CHANNEL_COLORS,
  AUTO_PARAMS,
  GROUP_IDS,
  MAX_BPM,
  MAX_SONG_STEPS,
  MAX_TRACKS,
  MIN_TRACKS,
  MAX_STEPS,
  MIN_BPM,
  PATTERN_LENGTHS,
  TICKS_PER_STEP,
  type Arrangement,
  type AutoLane,
  type AutoParam,
  type AutoTarget,
  type BusMix,
  type Clip,
  type Channel,
  type ChannelMix,
  type DelayTime,
  type GroupId,
  type LoopStyle,
  type MixerState,
  type Note,
  type Pattern,
  type PatternLength,
  type ProjectDoc,
  type SampleSource,
  type SamplerSettings,
  type TrashItem,
  MAX_TRASH,
} from './types';
import { t } from '../locale/lang';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, def: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
const LOOP_STYLES: readonly LoopStyle[] = ['soul', 'choir', 'strings', 'lofi', 'guitar'];
const MAX_TICK = MAX_STEPS * TICKS_PER_STEP;

function validateSource(v: unknown): SampleSource | null {
  if (!isObj(v)) return null;
  if (v['type'] === 'loop' && LOOP_STYLES.includes(v['style'] as LoopStyle)) {
    return {
      type: 'loop',
      style: v['style'] as LoopStyle,
      seed: Math.round(num(v['seed'], 1, 0, 1e9)),
      root: Math.round(num(v['root'], 0, 0, 11)),
      mode: v['mode'] === 'major' ? 'major' : 'minor',
      bpm: num(v['bpm'], 90, MIN_BPM, MAX_BPM),
      bars: Math.round(num(v['bars'], 2, 1, 8)),
    };
  }
  if (v['type'] === 'import' && typeof v['id'] === 'string') {
    return { type: 'import', id: v['id'], name: typeof v['name'] === 'string' ? v['name'].slice(0, 120) : 'Próbka' };
  }
  return null;
}

function validateSample(v: unknown): SamplerSettings | undefined {
  if (!isObj(v)) return undefined;
  const source = validateSource(v['source']);
  if (!source) return undefined;
  const raw = Array.isArray(v['slices']) ? v['slices'] : [];
  const slices = raw
    .filter(isObj)
    .map((s) => ({ start: num(s['start'], 0, 0, 0.999), pitch: Math.round(num(s['pitch'], 0, -24, 24)), reverse: s['reverse'] === true }))
    .sort((a, b) => a.start - b.start)
    .slice(0, 64);
  if (!slices.length || slices[0]!.start > 0) slices.unshift({ start: 0, pitch: 0, reverse: false });
  return { source, slices };
}

function validateNotes(v: unknown): Note[] {
  if (!Array.isArray(v)) return [];
  const out: Note[] = [];
  for (const n of v.slice(0, 4096)) {
    if (!isObj(n)) continue;
    const start = Math.round(num(n['start'], -1, -1, MAX_TICK - 1));
    if (start < 0) continue;
    const note: Note = {
      id: typeof n['id'] === 'string' ? n['id'] : `n-${out.length}-${start}`,
      pitch: Math.round(num(n['pitch'], 60, 0, 127)),
      start,
      length: Math.round(num(n['length'], TICKS_PER_STEP, 1, MAX_TICK - start)),
      velocity: Math.round(num(n['velocity'], 100, 1, 127)),
    };
    if (n['slide'] === true) note.slide = true;
    out.push(note);
  }
  return out.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}

function validateChannelMix(v: unknown, kind: GeneratorKind, group: GroupId): ChannelMix {
  const def = defaultChannelMix(kind, group);
  if (!isObj(v)) return def;
  const out = { ...def };
  for (const k of Object.keys(CHANNEL_MIX_RANGES) as (keyof ChannelMix)[]) {
    const [min, max] = CHANNEL_MIX_RANGES[k];
    out[k] = num(v[k], def[k], min, max);
  }
  return out;
}

function validateMixer(v: unknown): MixerState {
  const def = defaultMixer();
  if (!isObj(v)) return def;
  const groupsRaw = isObj(v['groups']) ? v['groups'] : {};
  const groups = { ...def.groups };
  for (const g of GROUP_IDS) {
    const r = isObj(groupsRaw[g]) ? groupsRaw[g] : {};
    const d = def.groups[g];
    const bus: BusMix = {
      volume: num(r['volume'], d.volume, -60, 6),
      pan: num(r['pan'], d.pan, -1, 1),
      mute: r['mute'] === true,
      low: num(r['low'], d.low, -12, 12),
      mid: num(r['mid'], d.mid, -12, 12),
      high: num(r['high'], d.high, -12, 12),
      comp: num(r['comp'], d.comp, 0, 1),
    };
    groups[g] = bus;
  }
  const m = isObj(v['master']) ? v['master'] : {};
  const f = isObj(v['fx']) ? v['fx'] : {};
  const times: DelayTime[] = ['1/8', '3/16', '1/4'];
  return {
    groups,
    master: {
      volume: num(m['volume'], def.master.volume, -60, 6),
      low: num(m['low'], def.master.low, -12, 12),
      mid: num(m['mid'], def.master.mid, -12, 12),
      high: num(m['high'], def.master.high, -12, 12),
      glue: num(m['glue'], def.master.glue, 0, 1),
      clip: num(m['clip'], def.master.clip, 0, 6),
    },
    fx: {
      reverbSize: num(f['reverbSize'], def.fx.reverbSize, 0, 1),
      reverbDamp: num(f['reverbDamp'], def.fx.reverbDamp, 0, 1),
      reverbReturn: num(f['reverbReturn'], def.fx.reverbReturn, -60, 6),
      delayTime: times.includes(f['delayTime'] as DelayTime) ? (f['delayTime'] as DelayTime) : def.fx.delayTime,
      delayFeedback: num(f['delayFeedback'], def.fx.delayFeedback, 0, 0.9),
      delayReturn: num(f['delayReturn'], def.fx.delayReturn, -60, 6),
    },
  };
}

function validateTarget(v: unknown, channelIds: Set<string>): AutoTarget | null {
  if (!isObj(v)) return null;
  if (v['kind'] === 'master') return { kind: 'master', param: v['param'] === 'filter' ? 'filter' : 'volume' };
  if (v['kind'] === 'channel' && typeof v['channelId'] === 'string' && channelIds.has(v['channelId']) && AUTO_PARAMS.includes(v['param'] as AutoParam)) {
    return { kind: 'channel', channelId: v['channelId'], param: v['param'] as AutoParam };
  }
  return null;
}

function validateArrangement(v: unknown, patterns: Pattern[], channelIds: Set<string>): Arrangement {
  const patternIds = new Set(patterns.map((p) => p.id));
  if (!isObj(v)) {
    const first = patterns[0]!;
    return { tracks: 8, clips: [{ id: 'clip-1', patternId: first.id, track: 0, start: 0, length: first.length }], lanes: [] };
  }
  const tracks = Math.round(num(v['tracks'], 8, MIN_TRACKS, MAX_TRACKS));
  const clips: Clip[] = [];
  for (const c of Array.isArray(v['clips']) ? v['clips'].slice(0, 4000) : []) {
    if (!isObj(c)) continue;
    const audio = typeof c['channelId'] === 'string' && channelIds.has(c['channelId']) ? c['channelId'] : null;
    if (!audio && (typeof c['patternId'] !== 'string' || !patternIds.has(c['patternId']))) continue;
    const start = Math.round(num(c['start'], 0, 0, MAX_SONG_STEPS - 1));
    clips.push({
      id: typeof c['id'] === 'string' ? c['id'] : `clip-${clips.length}`,
      patternId: audio ? '' : (c['patternId'] as string),
      ...(audio ? { channelId: audio } : {}),
      track: Math.round(num(c['track'], 0, 0, tracks - 1)),
      start,
      length: Math.round(num(c['length'], 16, 1, MAX_SONG_STEPS - start)),
    });
  }
  const lanes: AutoLane[] = [];
  for (const l of Array.isArray(v['lanes']) ? v['lanes'].slice(0, 64) : []) {
    if (!isObj(l)) continue;
    const target = validateTarget(l['target'], channelIds);
    if (!target) continue;
    const points = (Array.isArray(l['points']) ? l['points'] : [])
      .filter(isObj)
      .map((p) => ({ step: num(p['step'], 0, 0, MAX_SONG_STEPS), value: num(p['value'], 0.5, 0, 1) }))
      .sort((a, b) => a.step - b.step)
      .slice(0, 2000);
    lanes.push({ id: typeof l['id'] === 'string' ? l['id'] : `lane-${lanes.length}`, target, points });
  }
  return { tracks, clips, lanes };
}

/**
 * Sprawdza i naprawia wczytany projekt (wersje 1–4). Zwraca null, jeśli nie da się go użyć.
 * Brakujące lub błędne pola dostają bezpieczne wartości domyślne; wynik ma zawsze wersję 4.
 */
function validateChannel(c: unknown): Channel | null {
  if (!isObj(c) || typeof c['id'] !== 'string' || typeof c['kind'] !== 'string' || !(c['kind'] in GENERATORS)) return null;
  const kind = c['kind'] as GeneratorKind;
  const sample = kind === 'sampler' ? validateSample(c['sample']) : undefined;
  if (kind === 'sampler' && !sample) return null;
  const group = (GROUP_IDS as readonly string[]).includes(c['group'] as string) ? (c['group'] as GroupId) : defaultGroup(kind);
  return {
    id: c['id'],
    name: typeof c['name'] === 'string' && c['name'].trim() ? c['name'].slice(0, 40) : kind,
    kind,
    params: resolveParams(GENERATORS[kind].params, isObj(c['params']) ? (c['params'] as Record<string, number>) : {}),
    seed: Math.round(num(c['seed'], 1, 0, 1e9)),
    note: Math.round(num(c['note'], 29, 12, 72)),
    volume: num(c['volume'], -6, -60, 6),
    pan: num(c['pan'], 0, -1, 1),
    mute: c['mute'] === true,
    solo: c['solo'] === true,
    color: Math.round(num(c['color'], 0, 0, CHANNEL_COLORS - 1)),
    ...(sample ? { sample } : {}),
    group,
    mix: validateChannelMix(c['mix'], kind, group),
  };
}

function stepsArray(v: unknown): number[] {
  const arr = Array.isArray(v) ? v : [];
  return Array.from({ length: MAX_STEPS }, (_, i) => Math.round(num(arr[i], 0, 0, 127)));
}

function validateTrash(raw: unknown): TrashItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TrashItem[] = [];
  for (const t of raw.slice(-MAX_TRASH)) {
    if (!isObj(t) || typeof t['id'] !== 'string') continue;
    const deletedAt = num(t['deletedAt'], 0, 0, 1e15);
    const index = Math.round(num(t['index'], 0, 0, 999));
    if (t['kind'] === 'channel') {
      const channel = validateChannel(t['channel']);
      if (!channel) continue;
      const steps: Record<string, number[]> = {};
      const notes: Record<string, Note[]> = {};
      for (const [k, v] of Object.entries(isObj(t['steps']) ? t['steps'] : {})) steps[k] = stepsArray(v);
      for (const [k, v] of Object.entries(isObj(t['notes']) ? t['notes'] : {})) notes[k] = validateNotes(v);
      const kept = validateArrangement({ tracks: MAX_TRACKS, lanes: t['lanes'], clips: t['clips'] }, [], new Set([channel.id]));
      out.push({ kind: 'channel', id: t['id'], deletedAt, index, channel, steps, notes, lanes: kept.lanes, ...(kept.clips.length ? { clips: kept.clips } : {}) });
    } else if (t['kind'] === 'pattern' && isObj(t['pattern']) && typeof t['pattern']['id'] === 'string') {
      const p = t['pattern'];
      const length = (PATTERN_LENGTHS as readonly number[]).includes(p['length'] as number) ? (p['length'] as PatternLength) : 16;
      const steps: Record<string, number[]> = {};
      const notes: Record<string, Note[]> = {};
      for (const [k, v] of Object.entries(isObj(p['steps']) ? p['steps'] : {})) steps[k] = stepsArray(v);
      for (const [k, v] of Object.entries(isObj(p['notes']) ? p['notes'] : {})) notes[k] = validateNotes(v);
      const pattern: Pattern = { id: p['id'] as string, name: typeof p['name'] === 'string' ? p['name'] : 'Pattern', length, steps, notes };
      const clips = Array.isArray(t['clips'])
        ? (t['clips'] as unknown[])
            .filter(isObj)
            .map((c) => ({ id: String(c['id']), patternId: pattern.id, track: Math.round(num(c['track'], 0, 0, 31)), start: Math.round(num(c['start'], 0, 0, 4095)), length: Math.round(num(c['length'], 16, 1, 4096)) }))
        : [];
      out.push({ kind: 'pattern', id: t['id'], deletedAt, index, pattern, clips });
    }
  }
  return out;
}

export function validateProject(raw: unknown): ProjectDoc | null {
  if (!isObj(raw) || ![1, 2, 3, 4].includes(raw['version'] as number) || !Array.isArray(raw['channels']) || !Array.isArray(raw['patterns'])) {
    return null;
  }

  const channels: Channel[] = [];
  for (const c of raw['channels']) {
    const ch = validateChannel(c);
    if (ch) channels.push(ch);
  }
  const ids = new Set(channels.map((c) => c.id));

  const patterns: Pattern[] = [];
  for (const p of raw['patterns']) {
    if (!isObj(p) || typeof p['id'] !== 'string') continue;
    const length = (PATTERN_LENGTHS as readonly number[]).includes(p['length'] as number) ? (p['length'] as PatternLength) : 16;
    const steps: Record<string, number[]> = {};
    const notes: Record<string, Note[]> = {};
    const rawSteps = isObj(p['steps']) ? p['steps'] : {};
    const rawNotes = isObj(p['notes']) ? p['notes'] : {};
    for (const id of ids) {
      const arr = Array.isArray(rawSteps[id]) ? (rawSteps[id] as unknown[]) : [];
      steps[id] = Array.from({ length: MAX_STEPS }, (_, i) => Math.round(num(arr[i], 0, 0, 127)));
      notes[id] = validateNotes(rawNotes[id]);
    }
    patterns.push({ id: p['id'], name: typeof p['name'] === 'string' ? p['name'] : 'Pattern', length, steps, notes });
  }
  if (patterns.length === 0) return null;

  const key = isObj(raw['key']) ? raw['key'] : {};
  const activeId =
    typeof raw['activePatternId'] === 'string' && patterns.some((p) => p.id === raw['activePatternId'])
      ? raw['activePatternId']
      : patterns[0]!.id;

  return {
    version: 4,
    name: typeof raw['name'] === 'string' && raw['name'].trim() ? raw['name'] : t('Nowy bit', 'New beat'),
    bpm: num(raw['bpm'], 140, MIN_BPM, MAX_BPM),
    swing: num(raw['swing'], 0, 0, 100),
    key: { root: Math.round(num(key['root'], 5, 0, 11)), mode: key['mode'] === 'major' ? 'major' : 'minor' },
    channels,
    patterns,
    activePatternId: activeId,
    mixer: validateMixer(raw['mixer']),
    arrangement: validateArrangement(raw['arrangement'], patterns, ids),
    ...(Array.isArray(raw['trash']) && raw['trash'].length ? { trash: validateTrash(raw['trash']) } : {}),
    ...(isObj(raw['voice']) ? { voice: validateVoice(raw['voice']) } : {}),
  };
}

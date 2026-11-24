import { GENERATORS } from '../instruments/registry';
import { resolveParams, type GeneratorKind } from '../instruments/types';
import {
  CHANNEL_COLORS,
  MAX_BPM,
  MAX_STEPS,
  MIN_BPM,
  PATTERN_LENGTHS,
  TICKS_PER_STEP,
  type Channel,
  type LoopStyle,
  type Note,
  type Pattern,
  type PatternLength,
  type ProjectDoc,
  type SampleSource,
  type SamplerSettings,
} from './types';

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

/**
 * Sprawdza i naprawia wczytany projekt (wersje 1 i 2). Zwraca null, jeśli nie da się go użyć.
 * Brakujące lub błędne pola dostają bezpieczne wartości domyślne; wynik ma zawsze wersję 2.
 */
export function validateProject(raw: unknown): ProjectDoc | null {
  if (!isObj(raw) || (raw['version'] !== 1 && raw['version'] !== 2) || !Array.isArray(raw['channels']) || !Array.isArray(raw['patterns'])) {
    return null;
  }

  const channels: Channel[] = [];
  for (const c of raw['channels']) {
    if (!isObj(c) || typeof c['id'] !== 'string' || typeof c['kind'] !== 'string' || !(c['kind'] in GENERATORS)) continue;
    const kind = c['kind'] as GeneratorKind;
    const sample = kind === 'sampler' ? validateSample(c['sample']) : undefined;
    if (kind === 'sampler' && !sample) continue;
    channels.push({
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
    });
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
    version: 2,
    name: typeof raw['name'] === 'string' && raw['name'].trim() ? raw['name'] : 'Nowy bit',
    bpm: num(raw['bpm'], 140, MIN_BPM, MAX_BPM),
    swing: num(raw['swing'], 0, 0, 100),
    key: { root: Math.round(num(key['root'], 5, 0, 11)), mode: key['mode'] === 'major' ? 'major' : 'minor' },
    channels,
    patterns,
    activePatternId: activeId,
  };
}

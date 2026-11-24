import { GENERATORS } from '../instruments/registry';
import { resolveParams, type GeneratorKind } from '../instruments/types';
import { CHANNEL_COLORS, MAX_BPM, MAX_STEPS, MIN_BPM, PATTERN_LENGTHS, type Channel, type Pattern, type PatternLength, type ProjectDoc } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, def: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;

/**
 * Sprawdza i naprawia wczytany projekt. Zwraca null, jeśli nie da się go użyć.
 * Brakujące lub błędne pola dostają bezpieczne wartości domyślne.
 */
export function validateProject(raw: unknown): ProjectDoc | null {
  if (!isObj(raw) || raw['version'] !== 1 || !Array.isArray(raw['channels']) || !Array.isArray(raw['patterns'])) return null;

  const channels: Channel[] = [];
  for (const c of raw['channels']) {
    if (!isObj(c) || typeof c['id'] !== 'string' || typeof c['kind'] !== 'string' || !(c['kind'] in GENERATORS)) continue;
    const kind = c['kind'] as GeneratorKind;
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
    });
  }
  const ids = new Set(channels.map((c) => c.id));

  const patterns: Pattern[] = [];
  for (const p of raw['patterns']) {
    if (!isObj(p) || typeof p['id'] !== 'string') continue;
    const length = (PATTERN_LENGTHS as readonly number[]).includes(p['length'] as number) ? (p['length'] as PatternLength) : 16;
    const steps: Record<string, number[]> = {};
    const rawSteps = isObj(p['steps']) ? p['steps'] : {};
    for (const id of ids) {
      const arr = Array.isArray(rawSteps[id]) ? (rawSteps[id] as unknown[]) : [];
      steps[id] = Array.from({ length: MAX_STEPS }, (_, i) => Math.round(num(arr[i], 0, 0, 127)));
    }
    patterns.push({ id: p['id'], name: typeof p['name'] === 'string' ? p['name'] : 'Pattern', length, steps });
  }
  if (patterns.length === 0) return null;

  const key = isObj(raw['key']) ? raw['key'] : {};
  const activeId = typeof raw['activePatternId'] === 'string' && patterns.some((p) => p.id === raw['activePatternId'])
    ? raw['activePatternId']
    : patterns[0]!.id;

  return {
    version: 1,
    name: typeof raw['name'] === 'string' && raw['name'].trim() ? raw['name'] : 'Nowy bit',
    bpm: num(raw['bpm'], 140, MIN_BPM, MAX_BPM),
    swing: num(raw['swing'], 0, 0, 100),
    key: { root: Math.round(num(key['root'], 5, 0, 11)), mode: key['mode'] === 'major' ? 'major' : 'minor' },
    channels,
    patterns,
    activePatternId: activeId,
  };
}

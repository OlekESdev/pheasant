import { DEFAULT_VOICE_SETTINGS, FX_IDS, fullOrder, type FxId, type VoiceClip, type VoiceSession, type VoiceSettings, type VoiceTake } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, def: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
const ID = /^[A-Za-z0-9_-]{1,80}$/;
export const MAX_TAKES = 64;
export const MAX_CLIPS = 256;
/** Najdłuższa oś wokalu: 20 minut. */
export const MAX_VOICE_SEC = 20 * 60;

/** Kopiuje znane pola liczbowe/logiczne z ograniczeniem zakresu, reszta z domyślnych. */
function group<T extends Record<string, number | boolean | string>>(raw: unknown, def: T, ranges: Partial<Record<keyof T, [number, number]>>): T {
  const r = isObj(raw) ? raw : {};
  const out = { ...def };
  for (const k of Object.keys(def) as (keyof T)[]) {
    const d = def[k];
    const v = r[k as string];
    if (typeof d === 'boolean') (out[k] as boolean) = bool(v, d);
    else if (typeof d === 'number') {
      const [lo, hi] = ranges[k] ?? [-1e6, 1e6];
      (out[k] as number) = num(v, d, lo, hi);
    }
  }
  return out;
}

export function validateSettings(raw: unknown): VoiceSettings {
  const r = isObj(raw) ? raw : {};
  const d = DEFAULT_VOICE_SETTINGS;
  const order = Array.isArray(r['order']) ? (r['order'] as unknown[]).filter((x): x is FxId => FX_IDS.includes(x as FxId)) : [];
  const uniq = fullOrder(order);
  const tuneRaw = isObj(r['tune']) ? r['tune'] : {};
  return {
    denoise: group(r['denoise'], d.denoise, { amount: [0, 1], sensitivity: [0, 1] }),
    gate: group(r['gate'], d.gate, { threshold: [-80, 0], ratio: [1, 50], range: [0, 80], attack: [0.1, 50], release: [5, 1000] }),
    tune: {
      ...group(r['tune'], d.tune, { root: [0, 11], speed: [0, 400], humanize: [0, 1], formant: [-6, 6], shift: [-12, 12] }),
      root: Math.round(num(tuneRaw['root'], d.tune.root, 0, 11)),
      mode: tuneRaw['mode'] === 'major' || tuneRaw['mode'] === 'chromatic' ? tuneRaw['mode'] : 'minor',
    },
    order: uniq,
    eq: group(r['eq'], d.eq, { hpf: [20, 400], mid: [-12, 12], midFreq: [150, 3000], presence: [-12, 12], air: [-12, 12] }),
    comp: group(r['comp'], d.comp, { threshold: [-60, 0], ratio: [1, 20], attack: [0.1, 100], release: [10, 1000], makeup: [0, 24] }),
    deess: group(r['deess'], d.deess, { freq: [3000, 10000], threshold: [-60, 0], amount: [0, 1] }),
    reverb: group(r['reverb'], d.reverb, { mix: [0, 1], size: [0, 1], damp: [0, 1] }),
    delay: group(r['delay'], d.delay, { mix: [0, 1], time: [0.02, 2], feedback: [0, 0.9] }),
    sat: group(r['sat'], d.sat, { drive: [0, 30], tone: [800, 16000], mix: [0, 1] }),
    filter: { ...group(r['filter'], d.filter, { freq: [80, 16000], reso: [0.3, 10], mix: [0, 1] }), mode: [0, 1, 2].includes((isObj(r['filter']) ? r['filter']['mode'] : undefined) as number) ? ((r['filter'] as Record<string, number>)['mode'] as number) : d.filter.mode },
    lofi: group(r['lofi'], d.lofi, { bits: [3, 16], rate: [1000, 44100], mix: [0, 1] }),
    chorus: group(r['chorus'], d.chorus, { rate: [0.05, 6], depth: [0.2, 10], mix: [0, 1] }),
    double: group(r['double'], d.double, { width: [0, 1], mix: [0, 1] }),
    phaser: group(r['phaser'], d.phaser, { rate: [0.05, 5], depth: [0, 1], feedback: [0, 0.9], mix: [0, 1] }),
    out: group(r['out'], d.out, { ceiling: [-12, 0], gain: [-24, 24] }),
    bypass: bool(r['bypass'], false),
  };
}

export function validateVoice(raw: unknown): VoiceSession {
  const r = isObj(raw) ? raw : {};
  const takes: VoiceTake[] = [];
  for (const t of Array.isArray(r['takes']) ? (r['takes'] as unknown[]).slice(0, MAX_TAKES) : []) {
    if (!isObj(t) || typeof t['id'] !== 'string' || !ID.test(t['id'])) continue;
    takes.push({
      id: t['id'],
      name: typeof t['name'] === 'string' ? t['name'].slice(0, 80) : 'Nagranie',
      sampleRate: Math.round(num(t['sampleRate'], 48000, 8000, 192000)),
      length: Math.round(num(t['length'], 0, 0, 192000 * MAX_VOICE_SEC)),
    });
  }
  const takeIds = new Set(takes.map((t) => t.id));
  const clips: VoiceClip[] = [];
  for (const c of Array.isArray(r['clips']) ? (r['clips'] as unknown[]).slice(0, MAX_CLIPS) : []) {
    if (!isObj(c) || typeof c['id'] !== 'string' || typeof c['takeId'] !== 'string' || !takeIds.has(c['takeId'])) continue;
    const duration = num(c['duration'], 0, 0, MAX_VOICE_SEC);
    if (duration < 0.01) continue;
    clips.push({
      id: c['id'],
      takeId: c['takeId'],
      offset: num(c['offset'], 0, 0, MAX_VOICE_SEC),
      duration,
      start: num(c['start'], 0, 0, MAX_VOICE_SEC),
      fadeIn: num(c['fadeIn'], 0, 0, duration / 2),
      fadeOut: num(c['fadeOut'], 0, 0, duration / 2),
      gain: num(c['gain'], 0, -40, 12),
    });
  }
  return { takes, clips, settings: validateSettings(r['settings']), volume: num(r['volume'], 0, -40, 12) };
}

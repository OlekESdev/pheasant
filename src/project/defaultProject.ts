import { findPreset } from '../library/presets';
import { defaultMixer } from '../mixer/defaults';
import { makeChannel } from './commands';
import { MAX_STEPS, type Channel, type ProjectDoc } from './types';
import { t } from '../locale/lang';

/** Zamienia zapis typu "x...x...x...x..." (16 znaków) na kroki; powtarza na 4 takty. */
export function stepPattern(bars: string[], velocity = 100): number[] {
  const out: number[] = [];
  for (let b = 0; b < 4; b++) {
    const bar = bars[b] ?? bars[bars.length - 1] ?? '';
    for (let i = 0; i < 16; i++) {
      const ch = bar[i] ?? '.';
      out.push(ch === 'x' ? velocity : ch === 'o' ? Math.round(velocity * 0.7) : 0);
    }
  }
  return out.slice(0, MAX_STEPS);
}

export function fromPreset(id: string, presetId: string, name: string, color: number, note = 29): Channel {
  const p = findPreset(presetId);
  if (!p) throw new Error(`Brak presetu ${presetId}`);
  return makeChannel({ name, kind: p.kind, params: p.params, seed: p.seed, note, tags: p.tags, ...(p.volume !== undefined ? { volume: p.volume } : {}) }, color, id);
}

/** Startowy bit: prosty trap 140 BPM w F-moll, żeby po naciśnięciu Play od razu coś grało. */
export function createDefaultProject(): ProjectDoc {
  const channels: Channel[] = [
    fromPreset('ch-kick', 'kick-trap-punch', 'Kick', 0),
    fromPreset('ch-clap', 'clap-trap', 'Clap', 1),
    fromPreset('ch-hat', 'hat-trap-closed', 'Hi-hat', 2),
    fromPreset('ch-openhat', 'openhat-trap', 'Open Hat', 3),
    fromPreset('ch-808', '808-trap-long', '808', 4, 29),
    fromPreset('ch-perc', 'perc-rim', 'Rimshot', 5),
  ];
  const steps: Record<string, number[]> = {
    'ch-kick': stepPattern(['x.........x.....', 'x.........x..x..', 'x.........x.....', 'x......x..x...x.']),
    'ch-clap': stepPattern(['........x.......']),
    'ch-hat': stepPattern(['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.xxxx', 'x.o.x.o.x.o.x.o.', 'x.o.x.o.xxo.xxxx']),
    'ch-openhat': stepPattern(['..............x.', '................', '..............x.', '................']),
    'ch-808': stepPattern(['x.........x.....', 'x.........x..x..', 'x.........x.....', 'x......x..x.....']),
    'ch-perc': stepPattern(['................', '.......x........', '................', '.......x.....x..'], 80),
  };
  return {
    version: 4,
    name: t('Nowy bit', 'New beat'),
    bpm: 140,
    swing: 0,
    key: { root: 5, mode: 'minor' },
    channels,
    patterns: [{ id: 'pat-1', name: 'Pattern 1', length: 64, steps, notes: Object.fromEntries(channels.map((c) => [c.id, []])) }],
    activePatternId: 'pat-1',
    mixer: defaultMixer(),
    arrangement: { tracks: 8, clips: [{ id: 'clip-1', patternId: 'pat-1', track: 0, start: 0, length: 64 }], lanes: [] },
  };
}

/** Projekt ćwiczebny do lekcji „Pierwszy bit”: cztery dźwięki, pusty jeden takt, pusta playlista. */
export function createPracticeProject(): ProjectDoc {
  const channels: Channel[] = [
    fromPreset('ch-kick', 'kick-trap-punch', 'Kick', 0),
    fromPreset('ch-clap', 'clap-trap', 'Clap', 1),
    fromPreset('ch-hat', 'hat-trap-closed', 'Hi-hat', 2),
    fromPreset('ch-808', '808-trap-long', '808', 4, 29),
  ];
  const empty = () => new Array<number>(MAX_STEPS).fill(0);
  return {
    version: 4,
    name: 'Pierwszy bit',
    bpm: 140,
    swing: 0,
    key: { root: 5, mode: 'minor' },
    channels,
    patterns: [{ id: 'pat-1', name: 'Pattern 1', length: 16, steps: Object.fromEntries(channels.map((c) => [c.id, empty()])), notes: Object.fromEntries(channels.map((c) => [c.id, []])) }],
    activePatternId: 'pat-1',
    mixer: defaultMixer(),
    arrangement: { tracks: 8, clips: [], lanes: [] },
  };
}

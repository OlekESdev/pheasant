import { mulberry32 } from '../instruments/dsp/random';
import { newId } from './ids';
import { TICKS_PER_STEP, type Note, type ProjectKey } from './types';

// Teoria muzyki dla piano rolla: skale, przyciąganie do skali, akordy, rolki hi-hatów, humanizacja.

export const SCALES: Record<ProjectKey['mode'], readonly number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
};

const pc = (n: number) => ((n % 12) + 12) % 12;

export function inScale(pitch: number, key: ProjectKey): boolean {
  return SCALES[key.mode].includes(pc(pitch - key.root));
}

/** Najbliższa nuta w skali (przy remisie w górę). */
export function snapToScale(pitch: number, key: ProjectKey): number {
  if (inScale(pitch, key)) return pitch;
  if (inScale(pitch + 1, key)) return pitch + 1;
  return pitch - 1;
}

/** Przesuwa nutę o `steps` stopni skali (dla akordów zgodnych ze skalą). */
export function scaleStep(pitch: number, steps: number, key: ProjectKey): number {
  const scale = SCALES[key.mode];
  const base = snapToScale(pitch, key);
  const rel = base - key.root;
  const octave = Math.floor(rel / 12);
  const idx = scale.indexOf(pc(rel));
  const total = idx + steps;
  const oct = octave + Math.floor(total / scale.length);
  const deg = ((total % scale.length) + scale.length) % scale.length;
  return key.root + oct * 12 + scale[deg]!;
}

export type ChordType = 'none' | 'triad' | 'seventh' | 'ninth' | 'sus2' | 'sus4' | 'power';
export const CHORD_TYPES: readonly ChordType[] = ['none', 'triad', 'seventh', 'ninth', 'sus2', 'sus4', 'power'];

/** Wysokości akordu zbudowanego na `root`. Z blokadą skali akordy są diatoniczne (zgodne z tonacją). */
export function chordPitches(root: number, type: ChordType, key: ProjectKey, lock: boolean): number[] {
  if (type === 'none') return [root];
  if (type === 'power') return [root, root + 7, root + 12];
  if (lock) {
    const stacks: Record<Exclude<ChordType, 'none' | 'power'>, number[]> = {
      triad: [0, 2, 4],
      seventh: [0, 2, 4, 6],
      ninth: [0, 2, 4, 6, 8],
      sus2: [0, 1, 4],
      sus4: [0, 3, 4],
    };
    return stacks[type].map((s) => scaleStep(root, s, key));
  }
  const intervals: Record<Exclude<ChordType, 'none' | 'power'>, number[]> = {
    triad: [0, 4, 7],
    seventh: [0, 4, 7, 10],
    ninth: [0, 4, 7, 10, 14],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
  };
  return intervals[type].map((i) => root + i);
}

export interface SnapOption {
  id: string;
  ticks: number;
}
/** Siatka przyciągania; 1/16 = jeden krok = 12 ticków. */
export const SNAP_OPTIONS: readonly SnapOption[] = [
  { id: '1/4', ticks: 48 },
  { id: '1/8', ticks: 24 },
  { id: '1/16', ticks: 12 },
  { id: '1/32', ticks: 6 },
  { id: '1/8T', ticks: 16 },
  { id: '1/16T', ticks: 8 },
  { id: 'off', ticks: 1 },
];

export const snapTick = (tick: number, grid: number) => Math.max(0, Math.round(tick / grid) * grid);
export const floorTick = (tick: number, grid: number) => Math.max(0, Math.floor(tick / grid) * grid);

export interface RollOption {
  id: string;
  ticks: number;
}
/** Podziały rolek hi-hatów. */
export const ROLL_OPTIONS: readonly RollOption[] = [
  { id: '1/32', ticks: 6 },
  { id: '1/32T', ticks: 4 },
  { id: '1/64', ticks: 3 },
  { id: '1/16T', ticks: 8 },
];

/** Seria krótkich nut od `from` do `to` (ticki), np. rolka hi-hatu. Siła lekko rośnie, jeśli `ramp`. */
export function rollNotes(from: number, to: number, division: number, pitch: number, velocity: number, ramp = true): Note[] {
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  const count = Math.max(1, Math.round((b - a) / division));
  return Array.from({ length: count }, (_, i) => ({
    id: newId('n'),
    pitch,
    start: a + i * division,
    length: division,
    velocity: Math.max(1, Math.min(127, Math.round(ramp ? velocity * (0.6 + 0.4 * (i / Math.max(1, count - 1))) : velocity))),
  }));
}

/**
 * Humanizacja: drobne losowe zmiany siły (±velAmount) i czasu (±tickAmount ticków).
 * Powtarzalna dla tego samego seeda. Nuty nie wychodzą poza pattern.
 */
export function humanize(notes: Note[], seed: number, maxTick: number, velAmount = 12, tickAmount = 1): Note[] {
  const rng = mulberry32(seed);
  return notes.map((n) => {
    const v = Math.round(n.velocity + (rng() * 2 - 1) * velAmount);
    const t = Math.round(n.start + (rng() * 2 - 1) * tickAmount);
    return {
      ...n,
      velocity: Math.max(1, Math.min(127, v)),
      start: Math.max(0, Math.min(maxTick - n.length, t)),
    };
  });
}

export const ticksToSteps = (ticks: number) => ticks / TICKS_PER_STEP;

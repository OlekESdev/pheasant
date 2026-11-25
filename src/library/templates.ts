import { fromPreset, stepPattern } from '../project/defaultProject';
import { defaultMixer } from '../mixer/defaults';
import type { Channel, ProjectDoc } from '../project/types';

// Szablony startowe: gotowy rytm w typowym tempie gatunku. Dźwięki z biblioteki fabrycznej.

interface Row {
  preset: string;
  name: string;
  /** Takty zapisane jako 16 znaków: x = uderzenie, o = cichsze, . = nic. */
  bars: string[];
  note?: number;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  bpm: number;
  swing: number;
  key: { root: number; mode: 'major' | 'minor' };
  rows: Row[];
}

export const TEMPLATES: readonly Template[] = [
  {
    id: 'trap-140',
    name: 'Trap 140',
    description: 'Szybkie hi-haty z rolkami, clap na 3, długie 808.',
    bpm: 140,
    swing: 0,
    key: { root: 5, mode: 'minor' },
    rows: [
      { preset: 'kick-trap-punch', name: 'Kick', bars: ['x.........x.....', 'x.........x..x..', 'x.........x.....', 'x......x..x...x.'] },
      { preset: 'clap-trap', name: 'Clap', bars: ['........x.......'] },
      { preset: 'hat-trap-closed', name: 'Hi-hat', bars: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.xxxx', 'x.o.x.o.x.o.x.o.', 'x.o.x.o.xxo.xxxx'] },
      { preset: 'openhat-trap', name: 'Open Hat', bars: ['..............x.', '................'] },
      { preset: '808-trap-long', name: '808', bars: ['x.........x.....', 'x.........x..x..'], note: 29 },
    ],
  },
  {
    id: 'drill-142',
    name: 'Drill 142',
    description: 'Ślizgające się 808, snare przesunięty, hi-haty w trójkach.',
    bpm: 142,
    swing: 0,
    key: { root: 1, mode: 'minor' },
    rows: [
      { preset: 'kick-trap-punch-short', name: 'Kick', bars: ['x.........x.....', '......x...x.....'] },
      { preset: 'snare-drill-tight', name: 'Snare', bars: ['........x.......', '........x.....x.'] },
      { preset: 'hat-trap-closed-tight', name: 'Hi-hat', bars: ['x..x..x.x..x.x..', 'x..x..x.x.x.x..x'] },
      { preset: 'perc-click', name: 'Perc', bars: ['...x.......x....', '.......x.....x..'] },
      { preset: '808-short-punch', name: '808', bars: ['x.....x...x.....', '......x...x...x.'], note: 25 },
    ],
  },
  {
    id: 'boombap-90',
    name: 'Boom bap 90',
    description: 'Ciepły, brudny bęben ze swingiem — klasyczny hip-hop.',
    bpm: 90,
    swing: 55,
    key: { root: 2, mode: 'minor' },
    rows: [
      { preset: 'kick-boombap-dusty', name: 'Kick', bars: ['x......x..x.....', 'x......x..x..x..'] },
      { preset: 'snare-boombap-fat', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-boombap-closed', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'perc-rim', name: 'Rimshot', bars: ['...............x', '.......x........'] },
    ],
  },
  {
    id: 'lofi-80',
    name: 'Lo-fi 80',
    description: 'Miękka perkusja ze swingiem do spokojnych klawiszy.',
    bpm: 80,
    swing: 60,
    key: { root: 9, mode: 'minor' },
    rows: [
      { preset: 'kick-lofi-soft', name: 'Kick', bars: ['x.......x.x.....', 'x.......x.......'] },
      { preset: 'snare-lofi-rim', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-soft', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.xo'] },
      { preset: 'perc-woodblock', name: 'Woodblock', bars: ['......x.........', '..............x.'] },
    ],
  },
  {
    id: 'pop-110',
    name: 'Pop 110',
    description: 'Prosty, równy rytm z jasnym snare i klaśnięciem.',
    bpm: 110,
    swing: 0,
    key: { root: 0, mode: 'major' },
    rows: [
      { preset: 'kick-house-tight', name: 'Kick', bars: ['x.......x.x.....'] },
      { preset: 'snare-pop-bright', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'clap-wide-room', name: 'Clap', bars: ['....x.......x...'] },
      { preset: 'hat-crisp', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: '808-clean-sub', name: '808', bars: ['x.......x.x.....'], note: 24 },
    ],
  },
  {
    id: 'house-124',
    name: 'House 124',
    description: 'Stopa na każdą ćwierćnutę, otwarty hi-hat pomiędzy.',
    bpm: 124,
    swing: 10,
    key: { root: 7, mode: 'minor' },
    rows: [
      { preset: 'kick-house-tight', name: 'Kick', bars: ['x...x...x...x...'] },
      { preset: 'clap-tight', name: 'Clap', bars: ['....x.......x...'] },
      { preset: 'openhat-long-short', name: 'Open Hat', bars: ['..x...x...x...x.'] },
      { preset: 'hat-crisp', name: 'Hi-hat', bars: ['x.xxx.xxx.xxx.xx'] },
      { preset: 'perc-conga', name: 'Conga', bars: ['.....x.....x..x.'] },
    ],
  },
  {
    id: 'soulchop-88',
    name: 'Soul chop 88',
    description: 'Ciężki bęben pod pociętą pętlę soul (dodaj pętlę z Przeglądarki).',
    bpm: 88,
    swing: 45,
    key: { root: 10, mode: 'major' },
    rows: [
      { preset: 'kick-soul-thump', name: 'Kick', bars: ['x.....x...x.....', 'x.....x...x..x..'] },
      { preset: 'snare-boombap-fat', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-boombap-closed-dusty', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'clap-lofi', name: 'Clap', bars: ['............x...'] },
    ],
  },
  {
    id: 'minimal-75',
    name: 'Minimal 808 75',
    description: 'Mało elementów, dużo miejsca: kick, clap i mocne 808.',
    bpm: 75,
    swing: 0,
    key: { root: 4, mode: 'minor' },
    rows: [
      { preset: 'kick-sub-long', name: 'Kick', bars: ['x...............', 'x.........x.....'] },
      { preset: 'clap-trap', name: 'Clap', bars: ['........x.......'] },
      { preset: 'hat-trap-closed-soft', name: 'Hi-hat', bars: ['..x...x...x...x.'] },
      { preset: '808-distorted', name: '808', bars: ['x...............', 'x.........x.....'], note: 28 },
    ],
  },
  {
    id: 'laidback-85',
    name: 'Laid-back abstract 85',
    description: 'Wyluzowany, lekko przesunięty rytm w średnim tempie.',
    bpm: 85,
    swing: 35,
    key: { root: 3, mode: 'major' },
    rows: [
      { preset: 'kick-lofi-soft-deep', name: 'Kick', bars: ['x.......x..x....', 'x......x..x.....'] },
      { preset: 'snare-lofi-rim', name: 'Snare', bars: ['....x.......x..o'] },
      { preset: 'hat-soft', name: 'Hi-hat', bars: ['x.ox.ox.x.ox.ox.'] },
      { preset: 'perc-woodblock', name: 'Woodblock', bars: ['..........x.....'] },
      { preset: '808-warm-laidback', name: '808', bars: ['x.......x..x....'], note: 27 },
    ],
  },
];

/** Nowy projekt z szablonu: 4 takty rytmu, pusta playlista z jednym klipem. */
export function projectFromTemplate(t: Template): ProjectDoc {
  const channels: Channel[] = t.rows.map((r, i) => fromPreset(`ch-${i + 1}`, r.preset, r.name, i, r.note ?? 29));
  const steps = Object.fromEntries(t.rows.map((r, i) => [`ch-${i + 1}`, stepPattern(r.bars)]));
  const notes = Object.fromEntries(channels.map((c) => [c.id, []]));
  return {
    version: 4,
    name: t.name,
    bpm: t.bpm,
    swing: t.swing,
    key: t.key,
    channels,
    patterns: [{ id: 'pat-1', name: 'Pattern 1', length: 64, steps, notes }],
    activePatternId: 'pat-1',
    mixer: defaultMixer(),
    arrangement: { tracks: 8, clips: [{ id: 'clip-1', patternId: 'pat-1', track: 0, start: 0, length: 64 }], lanes: [] },
  };
}

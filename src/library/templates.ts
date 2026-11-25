import { defaultMixer } from '../mixer/defaults';
import { fromPreset, stepPattern } from '../project/defaultProject';
import { mulberry32 } from '../instruments/dsp/random';
import { MAX_STEPS, type Channel, type Pattern, type ProjectDoc } from '../project/types';
import { autoArrange, toNotes, type GrooveRow } from './ideaCommands';
import { BASS_STYLES, buildIdea, CHORD_STYLES, DEFAULT_OCTAVE, MELODY_STYLES, progressionsFor, type IdeaKind } from './ideas';

// Gotowe bity: perkusja + 808 + akordy + melodia (8 taktów) i ułożony cały utwór (intro, zwrotki, refreny).
// Wszystko z własnej syntezy — można publikować i sprzedawać.

export interface TemplatePart {
  preset: string;
  name: string;
  kind: IdeaKind;
  style: string;
  octave?: number;
}

export interface Template {
  id: string;
  name: string;
  /** Grupa w oknie „Nowy projekt”. */
  genre: string;
  description: string;
  bpm: number;
  swing: number;
  key: { root: number; mode: 'major' | 'minor' };
  /** Progresja akordów z `ideas.ts`. */
  prog: string;
  /** Perkusja. Takty jako 16 znaków: x = uderzenie, o = cichsze, . = nic. */
  rows: GrooveRow[];
  /** Dźwięki grające nuty: bas/808, akordy, melodia. */
  parts: TemplatePart[];
}

export const TEMPLATES: readonly Template[] = [
  {
    id: 'trap-140',
    name: 'Trap 140',
    genre: 'Trap',
    description: 'Mroczne dzwonki, szybkie hi-haty z rolkami, długie 808.',
    bpm: 140,
    swing: 0,
    key: { root: 5, mode: 'minor' },
    prog: 'm-dark',
    rows: [
      { preset: 'kick-trap-punch', name: 'Kick', bars: ['x.........x.....', 'x.........x..x..', 'x.........x.....', 'x......x..x...x.'] },
      { preset: 'clap-trap', name: 'Clap', bars: ['........x.......'] },
      { preset: 'hat-trap-closed', name: 'Hi-hat', bars: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.xxxx', 'x.o.x.o.x.o.x.o.', 'x.o.x.o.xxo.xxxx'] },
      { preset: 'openhat-trap', name: 'Open Hat', bars: ['..............x.', '................'] },
    ],
    parts: [
      { preset: '808-trap-long', name: '808', kind: 'bass', style: 'trap' },
      { preset: 'syn-pad-dark', name: 'Pad', kind: 'chords', style: 'long' },
      { preset: 'syn-bell', name: 'Dzwonki', kind: 'melody', style: 'bells', octave: 5 },
    ],
  },
  {
    id: 'trap-melodic-150',
    name: 'Melodyjny trap 150',
    genre: 'Trap',
    description: 'Smutne pianino i flet — pod śpiewany rap.',
    bpm: 150,
    swing: 0,
    key: { root: 9, mode: 'minor' },
    prog: 'm-sad',
    rows: [
      { preset: 'kick-trap-punch-soft', name: 'Kick', bars: ['x.....x...x.....', 'x.........x..x..'] },
      { preset: 'snare-trap-crack', name: 'Snare', bars: ['........x.......'] },
      { preset: 'hat-trap-closed-soft', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.', 'x.x.x.xxx.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.xxx.x.x.xxxx'] },
      { preset: 'perc-rim', name: 'Rimshot', bars: ['......x.........', '..............x.'] },
    ],
    parts: [
      { preset: '808-warm-laidback', name: '808', kind: 'bass', style: 'trap' },
      { preset: 'syn-piano', name: 'Pianino', kind: 'chords', style: 'arp' },
      { preset: 'syn-flute', name: 'Flet', kind: 'melody', style: 'catchy', octave: 5 },
    ],
  },
  {
    id: 'trap-hard-160',
    name: 'Twardy trap 160',
    genre: 'Trap',
    description: 'Przesterowane 808, trąby i agresywny rytm.',
    bpm: 160,
    swing: 0,
    key: { root: 2, mode: 'minor' },
    prog: 'm-tense',
    rows: [
      { preset: 'kick-crunch', name: 'Kick', bars: ['x..x......x.....', 'x.....x...x..x..'] },
      { preset: 'clap-trap-tight', name: 'Clap', bars: ['........x.......', '........x.....x.'] },
      { preset: 'hat-trap-closed-metal', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.', 'xxx.x.x.x.x.xxxx'] },
      { preset: 'openhat-trap-short', name: 'Open Hat', bars: ['......x.........', '..............x.'] },
      { preset: 'perc-cowbell', name: 'Cowbell', bars: ['..x.....x..x....', '................'] },
    ],
    parts: [
      { preset: '808-growl', name: '808', kind: 'bass', style: 'bounce' },
      { preset: 'syn-brass', name: 'Trąby', kind: 'chords', style: 'stabs' },
      { preset: 'syn-lead-square', name: 'Lead', kind: 'melody', style: 'drill', octave: 4 },
    ],
  },
  {
    id: 'trap-guitar-130',
    name: 'Trap z gitarą 130',
    genre: 'Trap',
    description: 'Ciepła gitara i miękkie 808 — spokojniejszy klimat.',
    bpm: 130,
    swing: 0,
    key: { root: 4, mode: 'minor' },
    prog: 'm-wave',
    rows: [
      { preset: 'kick-rnb-round', name: 'Kick', bars: ['x.........x.....', 'x......x..x.....'] },
      { preset: 'clap-wide-room', name: 'Clap', bars: ['........x.......'] },
      { preset: 'hat-trap-closed', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.xxx.x.'] },
      { preset: 'openhat-dusty', name: 'Open Hat', bars: ['....x...........', '................'] },
    ],
    parts: [
      { preset: '808-rnb-round', name: '808', kind: 'bass', style: 'roots' },
      { preset: 'syn-guitar', name: 'Gitara', kind: 'chords', style: 'arp' },
      { preset: 'syn-whistle', name: 'Gwizd', kind: 'melody', style: 'slow', octave: 5 },
    ],
  },
  {
    id: 'plugg-145',
    name: 'Plugg 145',
    genre: 'Trap',
    description: 'Jasne, bajkowe dzwonki i skoczny bas.',
    bpm: 145,
    swing: 0,
    key: { root: 0, mode: 'major' },
    prog: 'M-dream',
    rows: [
      { preset: 'kick-trap-punch-short', name: 'Kick', bars: ['x.....x...x.....', 'x.....x..x..x...'] },
      { preset: 'clap-snap', name: 'Snap', bars: ['........x.......'] },
      { preset: 'hat-crisp', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.', 'x.x.xxx.x.x.x.xx'] },
      { preset: 'perc-triangle', name: 'Triangle', bars: ['....x.......x...', '................'] },
    ],
    parts: [
      { preset: '808-clean-sub', name: '808', kind: 'bass', style: 'bounce' },
      { preset: 'syn-pad-glass', name: 'Pad', kind: 'chords', style: 'long7' },
      { preset: 'syn-marimba', name: 'Marimba', kind: 'melody', style: 'hook', octave: 5 },
    ],
  },
  {
    id: 'drill-142',
    name: 'Drill 142',
    genre: 'Drill',
    description: 'Ślizgające się 808, przesunięty snare, hi-haty w trójkach.',
    bpm: 142,
    swing: 0,
    key: { root: 1, mode: 'minor' },
    prog: 'm-tense',
    rows: [
      { preset: 'kick-trap-punch-short', name: 'Kick', bars: ['x.........x.....', '......x...x.....'] },
      { preset: 'snare-drill-tight', name: 'Snare', bars: ['........x.......', '........x.....x.'] },
      { preset: 'hat-trap-closed-tight', name: 'Hi-hat', bars: ['x..x..x.x..x.x..', 'x..x..x.x.x.x..x'] },
      { preset: 'perc-click', name: 'Perc', bars: ['...x.......x....', '.......x.....x..'] },
    ],
    parts: [
      { preset: '808-drill-glide', name: '808', kind: 'bass', style: 'drill' },
      { preset: 'syn-strings-stab', name: 'Smyczki', kind: 'chords', style: 'bounce' },
      { preset: 'syn-grand-low', name: 'Pianino', kind: 'melody', style: 'drill', octave: 4 },
    ],
  },
  {
    id: 'drill-uk-140',
    name: 'UK Drill 140',
    genre: 'Drill',
    description: 'Ciemne pianino i chór w tle.',
    bpm: 140,
    swing: 0,
    key: { root: 6, mode: 'minor' },
    prog: 'm-dark',
    rows: [
      { preset: 'kick-drill-knock', name: 'Kick', bars: ['x......x..x.....', 'x.....x...x..x..'] },
      { preset: 'snare-drill-tight-snappy', name: 'Snare', bars: ['........x.......', '........x......x'] },
      { preset: 'hat-drill-thin', name: 'Hi-hat', bars: ['x..x..x.x..x..x.', 'x..x..xxx..x.x.x'] },
      { preset: 'openhat-trap-dark', name: 'Open Hat', bars: ['.....x..........', '................'] },
      { preset: 'perc-knock', name: 'Knock', bars: ['..x.........x...', '................'] },
    ],
    parts: [
      { preset: '808-drill-glide', name: '808', kind: 'bass', style: 'drill' },
      { preset: 'syn-choir', name: 'Chór', kind: 'chords', style: 'long' },
      { preset: 'syn-piano', name: 'Pianino', kind: 'melody', style: 'call', octave: 4 },
    ],
  },
  {
    id: 'drill-ny-144',
    name: 'NY Drill 144',
    genre: 'Drill',
    description: 'Dramatyczne smyczki i podbijane 808.',
    bpm: 144,
    swing: 0,
    key: { root: 10, mode: 'minor' },
    prog: 'm-epic',
    rows: [
      { preset: 'kick-drill-knock', name: 'Kick', bars: ['x.....x...x.....', 'x..x......x...x.'] },
      { preset: 'clap-drill', name: 'Clap', bars: ['........x.......', '........x.....x.'] },
      { preset: 'hat-drill-thin', name: 'Hi-hat', bars: ['x..x..x.x..x.x..', 'x.xx..x.x..x.xxx'] },
      { preset: 'perc-rim', name: 'Rimshot', bars: ['....x.......x...', '................'] },
    ],
    parts: [
      { preset: '808-short-punch', name: '808', kind: 'bass', style: 'drill' },
      { preset: 'syn-strings', name: 'Smyczki', kind: 'chords', style: 'half' },
      { preset: 'syn-strings-stab', name: 'Staccato', kind: 'melody', style: 'run', octave: 4 },
    ],
  },
  {
    id: 'boombap-90',
    name: 'Boom bap 90',
    genre: 'Boom bap',
    description: 'Ciepły, brudny bęben ze swingiem — klasyczny hip-hop.',
    bpm: 90,
    swing: 55,
    key: { root: 2, mode: 'minor' },
    prog: 'm-street',
    rows: [
      { preset: 'kick-boombap-dusty', name: 'Kick', bars: ['x......x..x.....', 'x......x..x..x..'] },
      { preset: 'snare-boombap-fat', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-boombap-closed', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'perc-rim', name: 'Rimshot', bars: ['...............x', '.......x........'] },
    ],
    parts: [
      { preset: '808-boombap-sub', name: 'Bas', kind: 'bass', style: 'boombap' },
      { preset: 'syn-keys-lofi', name: 'Klawisze', kind: 'chords', style: 'half' },
      { preset: 'syn-soul-keys', name: 'Melodia', kind: 'melody', style: 'call', octave: 4 },
    ],
  },
  {
    id: 'boombap-jazz-86',
    name: 'Jazzowy boom bap 86',
    genre: 'Boom bap',
    description: 'Rhodes i leniwy bas — w stylu lat 90.',
    bpm: 86,
    swing: 58,
    key: { root: 7, mode: 'major' },
    prog: 'M-jazzy',
    rows: [
      { preset: 'kick-vinyl', name: 'Kick', bars: ['x.....x...x.....', 'x.....x..x.x....'] },
      { preset: 'snare-tape', name: 'Snare', bars: ['....x.......x...', '....x.......x..o'] },
      { preset: 'hat-vinyl', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.xo'] },
      { preset: 'openhat-ride', name: 'Ride', bars: ['x...x...x...x...'] },
    ],
    parts: [
      { preset: 'syn-sub', name: 'Bas', kind: 'bass', style: 'boombap', octave: 1 },
      { preset: 'syn-rhodes', name: 'Rhodes', kind: 'chords', style: 'long7' },
      { preset: 'syn-flute', name: 'Flet', kind: 'melody', style: 'lazy', octave: 5 },
    ],
  },
  {
    id: 'boombap-hard-94',
    name: 'Twardy boom bap 94',
    genre: 'Boom bap',
    description: 'Mocne trąby i ciężki bęben — pod mocny rap.',
    bpm: 94,
    swing: 50,
    key: { root: 0, mode: 'minor' },
    prog: 'm-street',
    rows: [
      { preset: 'kick-soul-thump-hard', name: 'Kick', bars: ['x..x....x.x.....', 'x..x...x..x.....'] },
      { preset: 'snare-soul-crack', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-boombap-closed-dusty', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'clap-lofi', name: 'Clap', bars: ['............x...'] },
    ],
    parts: [
      { preset: '808-boombap-sub', name: 'Bas', kind: 'bass', style: 'boombap' },
      { preset: 'syn-brass', name: 'Trąby', kind: 'chords', style: 'stabs' },
      { preset: 'syn-organ', name: 'Organy', kind: 'melody', style: 'hook', octave: 4 },
    ],
  },
  {
    id: 'lofi-80',
    name: 'Lo-fi 80',
    genre: 'Lo-fi',
    description: 'Miękka perkusja ze swingiem i spokojne klawisze.',
    bpm: 80,
    swing: 60,
    key: { root: 9, mode: 'minor' },
    prog: 'm-soul',
    rows: [
      { preset: 'kick-lofi-soft', name: 'Kick', bars: ['x.......x.x.....', 'x.......x.......'] },
      { preset: 'snare-lofi-rim', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-soft', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.xo'] },
      { preset: 'perc-woodblock', name: 'Woodblock', bars: ['......x.........', '..............x.'] },
    ],
    parts: [
      { preset: 'syn-sub', name: 'Bas', kind: 'bass', style: 'lazy', octave: 1 },
      { preset: 'syn-keys-lofi', name: 'Klawisze', kind: 'chords', style: 'broken' },
      { preset: 'syn-rhodes', name: 'Rhodes', kind: 'melody', style: 'lazy', octave: 4 },
    ],
  },
  {
    id: 'lofi-rain-72',
    name: 'Lo-fi do nauki 72',
    genre: 'Lo-fi',
    description: 'Bardzo spokojny, nostalgiczny — do nauki i odpoczynku.',
    bpm: 72,
    swing: 62,
    key: { root: 3, mode: 'major' },
    prog: 'M-nostalgia',
    rows: [
      { preset: 'kick-lofi-soft-deep', name: 'Kick', bars: ['x.........x.....', 'x......x..x.....'] },
      { preset: 'snare-tape', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-shaker', name: 'Shaker', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'perc-bongo', name: 'Bongo', bars: ['...x......x.....', '..............x.'] },
    ],
    parts: [
      { preset: '808-warm-laidback', name: 'Bas', kind: 'bass', style: 'lazy' },
      { preset: 'syn-rhodes', name: 'Rhodes', kind: 'chords', style: 'long7' },
      { preset: 'syn-guitar', name: 'Gitara', kind: 'melody', style: 'simple', octave: 4 },
    ],
  },
  {
    id: 'soulchop-88',
    name: 'Soul 88',
    genre: 'Soul',
    description: 'Organy, chór i ciężki bęben — w stylu starego Kanye.',
    bpm: 88,
    swing: 45,
    key: { root: 10, mode: 'major' },
    prog: 'M-soul',
    rows: [
      { preset: 'kick-soul-thump', name: 'Kick', bars: ['x.....x...x.....', 'x.....x...x..x..'] },
      { preset: 'snare-boombap-fat', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-boombap-closed-dusty', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'clap-lofi', name: 'Clap', bars: ['............x...'] },
    ],
    parts: [
      { preset: '808-boombap-sub', name: 'Bas', kind: 'bass', style: 'boombap' },
      { preset: 'syn-organ', name: 'Organy', kind: 'chords', style: 'half' },
      { preset: 'syn-choir', name: 'Chór', kind: 'melody', style: 'slow', octave: 4 },
    ],
  },
  {
    id: 'rnb-70',
    name: 'R&B 70',
    genre: 'R&B',
    description: 'Wolny, zmysłowy: Rhodes, pstryknięcia i okrągły bas.',
    bpm: 70,
    swing: 20,
    key: { root: 8, mode: 'major' },
    prog: 'M-dream',
    rows: [
      { preset: 'kick-rnb-round', name: 'Kick', bars: ['x.........x.x...', 'x.......x.......'] },
      { preset: 'clap-snap', name: 'Snap', bars: ['....x.......x...'] },
      { preset: 'hat-shaker', name: 'Shaker', bars: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.xxx.x.'] },
      { preset: 'perc-conga', name: 'Conga', bars: ['.......x......x.', '................'] },
    ],
    parts: [
      { preset: '808-rnb-round', name: '808', kind: 'bass', style: 'lazy' },
      { preset: 'syn-rhodes', name: 'Rhodes', kind: 'chords', style: 'long7' },
      { preset: 'syn-pad-glass', name: 'Pad', kind: 'melody', style: 'slow', octave: 5 },
    ],
  },
  {
    id: 'rnb-bounce-98',
    name: 'Skoczne R&B 98',
    genre: 'R&B',
    description: 'Taneczne R&B z gitarą i mocniejszym rytmem.',
    bpm: 98,
    swing: 25,
    key: { root: 6, mode: 'minor' },
    prog: 'm-wave',
    rows: [
      { preset: 'kick-rnb-round', name: 'Kick', bars: ['x..x......x.....', 'x..x....x.x.....'] },
      { preset: 'snare-rnb-snap', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-pedal', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.xxx.x.x.'] },
      { preset: 'openhat-dusty', name: 'Open Hat', bars: ['..x.......x.....'] },
    ],
    parts: [
      { preset: '808-clean-sub', name: '808', kind: 'bass', style: 'bounce' },
      { preset: 'syn-guitar', name: 'Gitara', kind: 'chords', style: 'bounce' },
      { preset: 'syn-soul-keys', name: 'Klawisze', kind: 'melody', style: 'catchy', octave: 4 },
    ],
  },
  {
    id: 'pop-110',
    name: 'Pop 110',
    genre: 'Pop',
    description: 'Prosty, równy rytm i przebojowe akordy.',
    bpm: 110,
    swing: 0,
    key: { root: 0, mode: 'major' },
    prog: 'M-pop',
    rows: [
      { preset: 'kick-house-tight', name: 'Kick', bars: ['x.......x.x.....'] },
      { preset: 'snare-pop-bright', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'clap-wide-room', name: 'Clap', bars: ['....x.......x...'] },
      { preset: 'hat-crisp', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
    ],
    parts: [
      { preset: '808-clean-sub', name: 'Bas', kind: 'bass', style: 'bounce' },
      { preset: 'syn-piano', name: 'Pianino', kind: 'chords', style: 'stabs' },
      { preset: 'syn-lead', name: 'Lead', kind: 'melody', style: 'hook', octave: 4 },
    ],
  },
  {
    id: 'pop-ballad-76',
    name: 'Ballada 76',
    genre: 'Pop',
    description: 'Pianino i smyczki — pod śpiewany refren.',
    bpm: 76,
    swing: 0,
    key: { root: 7, mode: 'major' },
    prog: 'M-nostalgia',
    rows: [
      { preset: 'kick-rnb-round', name: 'Kick', bars: ['x.........x.....'] },
      { preset: 'snare-big-room', name: 'Snare', bars: ['........x.......'] },
      { preset: 'hat-pedal', name: 'Hi-hat', bars: ['x...x...x...x...'] },
      { preset: 'perc-tom-rack', name: 'Tom', bars: ['................', '............x.x.'] },
    ],
    parts: [
      { preset: 'syn-sub', name: 'Bas', kind: 'bass', style: 'roots', octave: 1 },
      { preset: 'syn-piano', name: 'Pianino', kind: 'chords', style: 'arp' },
      { preset: 'syn-strings', name: 'Smyczki', kind: 'melody', style: 'slow', octave: 4 },
    ],
  },
  {
    id: 'afro-104',
    name: 'Afrobeat 104',
    genre: 'Pop',
    description: 'Słoneczny, bujający rytm z marimbą.',
    bpm: 104,
    swing: 15,
    key: { root: 4, mode: 'major' },
    prog: 'M-happy',
    rows: [
      { preset: 'kick-house-tight', name: 'Kick', bars: ['x.....x...x.....', 'x.....x...x..x..'] },
      { preset: 'perc-rim', name: 'Rimshot', bars: ['...x..x....x..x.'] },
      { preset: 'hat-shaker', name: 'Shaker', bars: ['x.xxx.xxx.xxx.xx'] },
      { preset: 'perc-conga', name: 'Conga', bars: ['..x.....x.x.....', '..x..x..x.x.....'] },
      { preset: 'clap-snap', name: 'Snap', bars: ['....x.......x...'] },
    ],
    parts: [
      { preset: '808-pluck', name: 'Bas', kind: 'bass', style: 'bounce' },
      { preset: 'syn-guitar', name: 'Gitara', kind: 'chords', style: 'bounce' },
      { preset: 'syn-marimba', name: 'Marimba', kind: 'melody', style: 'catchy', octave: 5 },
    ],
  },
  {
    id: 'reggaeton-95',
    name: 'Reggaeton 95',
    genre: 'Pop',
    description: 'Rytm dembow: stopa równo, werbel „bum-ci-bum-ci”.',
    bpm: 95,
    swing: 0,
    key: { root: 2, mode: 'minor' },
    prog: 'm-wave',
    rows: [
      { preset: 'kick-house-tight', name: 'Kick', bars: ['x...x...x...x...'] },
      { preset: 'snare-rnb-snap', name: 'Snare', bars: ['...x..x....x..x.'] },
      { preset: 'hat-crisp', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'perc-cowbell', name: 'Cowbell', bars: ['................', '..........x...x.'] },
    ],
    parts: [
      { preset: '808-pluck', name: 'Bas', kind: 'bass', style: 'bounce' },
      { preset: 'syn-pluck', name: 'Pluck', kind: 'chords', style: 'stabs' },
      { preset: 'syn-whistle', name: 'Gwizd', kind: 'melody', style: 'hook', octave: 5 },
    ],
  },
  {
    id: 'house-124',
    name: 'House 124',
    genre: 'Elektronika',
    description: 'Stopa na każdą ćwierćnutę, akordy „na i”.',
    bpm: 124,
    swing: 10,
    key: { root: 7, mode: 'minor' },
    prog: 'm-rise',
    rows: [
      { preset: 'kick-house-tight', name: 'Kick', bars: ['x...x...x...x...'] },
      { preset: 'clap-tight', name: 'Clap', bars: ['....x.......x...'] },
      { preset: 'openhat-long-short', name: 'Open Hat', bars: ['..x...x...x...x.'] },
      { preset: 'hat-crisp', name: 'Hi-hat', bars: ['x.xxx.xxx.xxx.xx'] },
      { preset: 'perc-conga', name: 'Conga', bars: ['.....x.....x..x.'] },
    ],
    parts: [
      { preset: 'syn-sub', name: 'Bas', kind: 'bass', style: 'house', octave: 1 },
      { preset: 'syn-house-stab', name: 'Stab', kind: 'chords', style: 'offbeat' },
      { preset: 'syn-pluck', name: 'Pluck', kind: 'melody', style: 'high', octave: 5 },
    ],
  },
  {
    id: 'deephouse-120',
    name: 'Deep house 120',
    genre: 'Elektronika',
    description: 'Ciepłe akordy i miękki, głęboki bas.',
    bpm: 120,
    swing: 12,
    key: { root: 9, mode: 'minor' },
    prog: 'm-soul',
    rows: [
      { preset: 'kick-house-tight-soft', name: 'Kick', bars: ['x...x...x...x...'] },
      { preset: 'clap-snap', name: 'Snap', bars: ['....x.......x...'] },
      { preset: 'hat-shaker', name: 'Shaker', bars: ['..x...x...x...x.', '..x...x...x..xx.'] },
      { preset: 'perc-clave', name: 'Clave', bars: ['...x..x......x..'] },
    ],
    parts: [
      { preset: 'syn-sub', name: 'Bas', kind: 'bass', style: 'octaves', octave: 1 },
      { preset: 'syn-rhodes', name: 'Rhodes', kind: 'chords', style: 'offbeat' },
      { preset: 'syn-pad-warm', name: 'Pad', kind: 'melody', style: 'slow', octave: 4 },
    ],
  },
  {
    id: 'synthwave-100',
    name: 'Synthwave 100',
    genre: 'Elektronika',
    description: 'Lata 80: gruby bas, arpeggio i wielki werbel.',
    bpm: 100,
    swing: 0,
    key: { root: 11, mode: 'minor' },
    prog: 'm-epic',
    rows: [
      { preset: 'kick-techno', name: 'Kick', bars: ['x...x...x...x...'] },
      { preset: 'snare-big-room', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'hat-crisp', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'perc-tom-low', name: 'Tom', bars: ['................', '............xxx.'] },
    ],
    parts: [
      { preset: 'syn-reese', name: 'Bas', kind: 'bass', style: 'octaves', octave: 1 },
      { preset: 'syn-pluck', name: 'Arpeggio', kind: 'chords', style: 'arp16' },
      { preset: 'syn-lead', name: 'Lead', kind: 'melody', style: 'simple', octave: 4 },
    ],
  },
  {
    id: 'techno-128',
    name: 'Techno 128',
    genre: 'Elektronika',
    description: 'Twarda stopa, mroczny bas i hipnotyczny motyw.',
    bpm: 128,
    swing: 0,
    key: { root: 5, mode: 'minor' },
    prog: 'm-dark',
    rows: [
      { preset: 'kick-techno', name: 'Kick', bars: ['x...x...x...x...'] },
      { preset: 'clap-tight', name: 'Clap', bars: ['....x.......x...'] },
      { preset: 'hat-trap-closed-metal', name: 'Hi-hat', bars: ['..x...x...x...x.'] },
      { preset: 'openhat-sizzle', name: 'Open Hat', bars: ['......x.......x.'] },
      { preset: 'perc-zap-tom', name: 'Laser', bars: ['...x......x.....', '................'] },
    ],
    parts: [
      { preset: 'syn-reese', name: 'Bas', kind: 'bass', style: 'house', octave: 1 },
      { preset: 'syn-pad-dark', name: 'Pad', kind: 'chords', style: 'long' },
      { preset: 'syn-lead-square', name: 'Motyw', kind: 'melody', style: 'high', octave: 4 },
    ],
  },
  {
    id: 'minimal-75',
    name: 'Minimal 808 75',
    genre: 'Minimal',
    description: 'Mało elementów, dużo miejsca: kick, clap i mocne 808.',
    bpm: 75,
    swing: 0,
    key: { root: 4, mode: 'minor' },
    prog: 'm-dark',
    rows: [
      { preset: 'kick-sub-long', name: 'Kick', bars: ['x...............', 'x.........x.....'] },
      { preset: 'clap-trap', name: 'Clap', bars: ['........x.......'] },
      { preset: 'hat-trap-closed-soft', name: 'Hi-hat', bars: ['..x...x...x...x.'] },
    ],
    parts: [
      { preset: '808-distorted', name: '808', kind: 'bass', style: 'lazy' },
      { preset: 'syn-choir-ooh', name: 'Chór', kind: 'chords', style: 'long' },
      { preset: 'syn-bell', name: 'Dzwonki', kind: 'melody', style: 'high', octave: 5 },
    ],
  },
  {
    id: 'laidback-85',
    name: 'Laid-back 85',
    genre: 'Laid-back',
    description: 'Wyluzowany, lekko przesunięty rytm w średnim tempie.',
    bpm: 85,
    swing: 35,
    key: { root: 3, mode: 'major' },
    prog: 'M-dream',
    rows: [
      { preset: 'kick-lofi-soft-deep', name: 'Kick', bars: ['x.......x..x....', 'x......x..x.....'] },
      { preset: 'snare-lofi-rim', name: 'Snare', bars: ['....x.......x..o'] },
      { preset: 'hat-soft', name: 'Hi-hat', bars: ['x.ox.ox.x.ox.ox.'] },
      { preset: 'perc-woodblock', name: 'Woodblock', bars: ['..........x.....'] },
    ],
    parts: [
      { preset: '808-warm-laidback', name: '808', kind: 'bass', style: 'lazy' },
      { preset: 'syn-pad-warm', name: 'Pad', kind: 'chords', style: 'long7' },
      { preset: 'syn-whistle', name: 'Gwizd', kind: 'melody', style: 'lazy', octave: 5 },
    ],
  },
  {
    id: 'gfunk-95',
    name: 'West Coast 95',
    genre: 'Laid-back',
    description: 'Kalifornijski klimat: wysoki gwizd i sprężysty bas.',
    bpm: 95,
    swing: 30,
    key: { root: 7, mode: 'minor' },
    prog: 'm-wave',
    rows: [
      { preset: 'kick-boombap-dusty-clean', name: 'Kick', bars: ['x..x......x.....', 'x..x....x.x.....'] },
      { preset: 'snare-pop-bright', name: 'Snare', bars: ['....x.......x...'] },
      { preset: 'clap-wide-room', name: 'Clap', bars: ['....x.......x...'] },
      { preset: 'hat-boombap-closed', name: 'Hi-hat', bars: ['x.x.x.x.x.x.x.x.'] },
      { preset: 'perc-cowbell', name: 'Cowbell', bars: ['..x...x...x...x.'] },
    ],
    parts: [
      { preset: 'syn-bass', name: 'Bas', kind: 'bass', style: 'bounce', octave: 1 },
      { preset: 'syn-soul-keys', name: 'Klawisze', kind: 'chords', style: 'stabs' },
      { preset: 'syn-whistle', name: 'Gwizd', kind: 'melody', style: 'call', octave: 5 },
    ],
  },
];

export const TEMPLATE_GENRES: readonly string[] = [...new Set(TEMPLATES.map((t) => t.genre))];

export const HOOK_NAME = 'Refren';

/** Nowy projekt z gotowego bitu: refren (8 taktów w dwóch patternach), intro, zwrotka i ułożona playlista. */
export function projectFromTemplate(t: Template): ProjectDoc {
  let n = 0;
  const ids = (prefix: string) => `${prefix}-${++n}`;
  const drums: Channel[] = t.rows.map((r, i) => fromPreset(`ch-${i + 1}`, r.preset, r.name, i));
  const tonal: Channel[] = t.parts.map((p, i) => fromPreset(`ch-${t.rows.length + i + 1}`, p.preset, p.name, t.rows.length + i, 24 + t.key.root));
  const channels = [...drums, ...tonal];
  const empty = () => new Array<number>(MAX_STEPS).fill(0);
  const pattern = (id: string, name: string, part: 'A' | 'B'): Pattern => ({
    id,
    name,
    length: 64,
    steps: Object.fromEntries(channels.map((c, i) => [c.id, i < t.rows.length ? stepPattern(t.rows[i]!.bars) : empty()])),
    notes: Object.fromEntries(
      channels.map((c, i) => {
        const p = t.parts[i - t.rows.length];
        return [c.id, p ? toNotes(buildIdea(p.kind, p.style, t.prog, t.key, part, p.octave ?? DEFAULT_OCTAVE[p.kind]), ids) : []];
      }),
    ),
  });
  const doc: ProjectDoc = {
    version: 4,
    name: t.name,
    bpm: t.bpm,
    swing: t.swing,
    key: t.key,
    channels,
    patterns: [pattern('pat-1', HOOK_NAME, 'A'), pattern('pat-2', `${HOOK_NAME} B`, 'B')],
    activePatternId: 'pat-1',
    mixer: defaultMixer(),
    arrangement: { tracks: 8, clips: [], lanes: [] },
  };
  return autoArrange(ids).apply(doc);
}

/** „Zaskocz mnie”: losowy gatunek, tonacja, progresja i style — za każdym razem inny bit. */
export function randomTemplate(seed: number): Template {
  const rnd = mulberry32(seed);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
  const base = pick(TEMPLATES);
  const mode = rnd() < 0.7 ? 'minor' : 'major';
  const style: Record<IdeaKind, readonly { id: string }[]> = { bass: BASS_STYLES, chords: CHORD_STYLES, melody: MELODY_STYLES };
  return {
    ...base,
    id: `random-${seed}`,
    name: `${base.genre} — losowy`,
    bpm: Math.round(base.bpm * (0.94 + rnd() * 0.12)),
    key: { root: Math.floor(rnd() * 12), mode },
    prog: pick(progressionsFor(mode)).id,
    // bas zostaje w stylu gatunku; akordy i melodia są losowane
    parts: base.parts.map((p) => (p.kind === 'bass' ? p : { ...p, style: pick(style[p.kind]).id })),
  };
}

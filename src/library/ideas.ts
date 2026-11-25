import { SCALES } from '../project/theory';
import { TICKS_PER_STEP, type ProjectKey } from '../project/types';

// „Gotowe pomysły”: progresje akordów, melodie i linie basu zapisane jako stopnie skali,
// więc pasują do każdej tonacji projektu. Wszystko własne — bez cudzych nagrań.

export interface IdeaNote {
  pitch: number;
  /** Początek i długość w tickach od początku 4-taktowego patternu. */
  start: number;
  length: number;
  velocity: number;
  slide?: boolean;
}

const BAR = 16 * TICKS_PER_STEP;
export const IDEA_BARS = 8;

/** Wysokość MIDI stopnia skali (0 = tonika; może być ujemny albo ≥ 7). `octave` 4 → okolice C4. */
export function degreePitch(key: ProjectKey, degree: number, octave: number): number {
  const scale = SCALES[key.mode];
  const oct = Math.floor(degree / 7);
  const d = ((degree % 7) + 7) % 7;
  return 12 * (octave + 1) + key.root + oct * 12 + scale[d]!;
}

// ---------- progresje ----------

export interface Progression {
  id: string;
  name: string;
  mood: string;
  mode: ProjectKey['mode'];
  /** Stopień akordu w każdym z 8 taktów (0 = akord na tonice). */
  bars: readonly number[];
}

export const PROGRESSIONS: readonly Progression[] = [
  { id: 'm-dark', name: 'Mroczna', mood: 'trap, drill', mode: 'minor', bars: [0, 0, 5, 4, 0, 0, 5, 6] },
  { id: 'm-epic', name: 'Epicka', mood: 'trap, pop', mode: 'minor', bars: [0, 5, 2, 6, 0, 5, 2, 6] },
  { id: 'm-sad', name: 'Smutna', mood: 'emo rap, lo-fi', mode: 'minor', bars: [0, 5, 3, 4, 0, 5, 3, 6] },
  { id: 'm-tense', name: 'Niepokojąca', mood: 'drill', mode: 'minor', bars: [0, 1, 0, 4, 0, 1, 5, 4] },
  { id: 'm-street', name: 'Uliczna', mood: 'boom bap', mode: 'minor', bars: [0, 3, 0, 4, 0, 3, 5, 4] },
  { id: 'm-wave', name: 'Falująca', mood: 'trap, r&b', mode: 'minor', bars: [0, 6, 5, 6, 0, 6, 5, 4] },
  { id: 'm-rise', name: 'Wznosząca', mood: 'pop, house', mode: 'minor', bars: [5, 6, 0, 0, 5, 6, 0, 2] },
  { id: 'm-soul', name: 'Soulowa', mood: 'soul, lo-fi', mode: 'minor', bars: [0, 3, 6, 2, 5, 3, 4, 4] },
  { id: 'M-pop', name: 'Przebojowa', mood: 'pop', mode: 'major', bars: [0, 4, 5, 3, 0, 4, 5, 3] },
  { id: 'M-happy', name: 'Słoneczna', mood: 'pop, afro', mode: 'major', bars: [0, 3, 4, 3, 0, 3, 4, 4] },
  { id: 'M-nostalgia', name: 'Nostalgiczna', mood: 'lo-fi, r&b', mode: 'major', bars: [0, 5, 3, 4, 0, 5, 1, 4] },
  { id: 'M-dream', name: 'Rozmarzona', mood: 'r&b, laid-back', mode: 'major', bars: [3, 4, 2, 5, 3, 4, 0, 0] },
  { id: 'M-soul', name: 'Soulowa (dur)', mood: 'soul chop', mode: 'major', bars: [0, 2, 3, 4, 0, 2, 3, 4] },
  { id: 'M-jazzy', name: 'Jazzująca', mood: 'boom bap, lo-fi', mode: 'major', bars: [1, 4, 0, 5, 1, 4, 0, 0] },
];

export function progressionsFor(mode: ProjectKey['mode']): Progression[] {
  return PROGRESSIONS.filter((p) => p.mode === mode);
}

// ---------- style ----------

/** [krok w takcie (0…15), długość w krokach, przesunięcie w stopniach skali względem akordu, podjazd?] */
type Ev = readonly [number, number, number, boolean?];

export interface Style {
  id: string;
  name: string;
  hint: string;
}

type Hit = readonly [step: number, len: number, voices?: readonly number[]];

interface ChordStyle extends Style {
  seventh?: boolean;
  /** Dla każdego uderzenia: krok, długość i które głosy akordu grają (indeksy 0…3; puste = wszystkie). */
  hits: readonly Hit[];
}

export const CHORD_STYLES: readonly ChordStyle[] = [
  { id: 'long', name: 'Długie akordy', hint: 'Jeden akord na takt — spokojne tło.', hits: [[0, 16]] },
  { id: 'long7', name: 'Długie, jazzowe', hint: 'Akordy z dodatkową nutą — cieplej, bardziej lo-fi i R&B.', seventh: true, hits: [[0, 16]] },
  { id: 'half', name: 'Dwa na takt', hint: 'Akord powtórzony w połowie taktu.', hits: [[0, 7], [8, 7]] },
  { id: 'stabs', name: 'Uderzenia', hint: 'Krótkie, rytmiczne akordy — trap i pop.', hits: [[0, 2], [3, 2], [6, 3], [10, 2], [12, 3]] },
  { id: 'offbeat', name: 'Na „i” (house)', hint: 'Akord pomiędzy stopami — taneczny puls.', hits: [[2, 2], [6, 2], [10, 2], [14, 2]] },
  { id: 'arp', name: 'Rozłożone (wolno)', hint: 'Nuty akordu po kolei, ósemkami.', hits: [[0, 2, [0]], [2, 2, [1]], [4, 2, [2]], [6, 2, [1]], [8, 2, [0]], [10, 2, [1]], [12, 2, [2]], [14, 2, [3]]] },
  { id: 'arp16', name: 'Rozłożone (szybko)', hint: 'Szybkie arpeggio — elektronika, trap.', hits: Array.from({ length: 16 }, (_, i): Hit => [i, 1, [[0, 1, 2, 3, 2, 1][i % 6]!]]) },
  { id: 'broken', name: 'Leniwe (lo-fi)', hint: 'Najpierw dół akordu, potem góra — jak grane ręką.', seventh: true, hits: [[0, 6, [0]], [3, 9, [1, 2, 3]], [12, 4, [0, 2]]] },
  { id: 'bounce', name: 'Skoczne', hint: 'Synkopowany rytm 3-3-2.', hits: [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]] },
];

interface LineStyle extends Style {
  /** Takty motywu (powtarzane w kółko); ostatni takt frazy bierze `end`, jeśli jest. */
  bars: readonly (readonly Ev[])[];
  end?: readonly Ev[];
}

export const MELODY_STYLES: readonly LineStyle[] = [
  { id: 'simple', name: 'Prosta', hint: 'Kilka długich nut — łatwo zapamiętać.', bars: [[[0, 4, 4], [4, 4, 2], [8, 8, 0]], [[0, 4, 2], [4, 2, 4], [6, 2, 2], [8, 8, 0]]], end: [[0, 4, 2], [4, 4, 1], [8, 8, 0]] },
  { id: 'catchy', name: 'Chwytliwa', hint: 'Synkopowany motyw, który wpada w ucho.', bars: [[[0, 3, 4], [3, 3, 4], [6, 2, 2], [10, 2, 4], [12, 4, 5]], [[0, 3, 4], [3, 3, 2], [6, 4, 0], [12, 2, 1], [14, 2, 2]]], end: [[0, 3, 4], [3, 3, 2], [6, 10, 0]] },
  { id: 'bells', name: 'Dzwonki (trap)', hint: 'Rzadkie, wysokie nuty z dużą ilością miejsca.', bars: [[[0, 3, 4], [3, 3, 2], [6, 6, 0], [14, 2, 2]], [[0, 3, 4], [3, 3, 2], [6, 4, 0], [10, 6, -1]]], end: [[0, 3, 4], [3, 3, 2], [6, 10, 0]] },
  { id: 'drill', name: 'Drillowa', hint: 'Niespokojny rytm 3-3-2 z małymi krokami.', bars: [[[0, 3, 0], [3, 3, 2], [6, 2, 1], [8, 3, 0], [11, 3, -1], [14, 2, 0]], [[0, 3, 2], [3, 3, 1], [6, 2, 0], [8, 8, 4]]], end: [[0, 3, 0], [3, 3, 2], [6, 2, 1], [8, 8, 0]] },
  { id: 'lazy', name: 'Leniwa (lo-fi)', hint: 'Spóźnione, miękkie frazy.', bars: [[[2, 4, 2], [7, 3, 4], [10, 6, 2]], [[2, 2, 1], [4, 4, 2], [10, 6, 0]]], end: [[2, 4, 2], [7, 9, 0]] },
  { id: 'call', name: 'Pytanie i odpowiedź', hint: 'Fraza w górę, potem odpowiedź w dół.', bars: [[[0, 2, 0], [2, 2, 2], [4, 4, 4], [10, 2, 4], [12, 4, 5]], [[0, 2, 4], [2, 2, 2], [4, 4, 0], [10, 6, 2]]], end: [[0, 2, 4], [2, 2, 2], [4, 12, 0]] },
  { id: 'hook', name: 'Refrenowa', hint: 'Powtarzana nuta i skok — typowy refren.', bars: [[[0, 2, 4], [2, 2, 4], [4, 2, 4], [6, 2, 5], [8, 4, 4], [12, 4, 2]], [[0, 2, 2], [2, 2, 2], [4, 2, 2], [6, 2, 4], [8, 8, 0]]], end: [[0, 2, 2], [2, 2, 2], [4, 2, 1], [6, 10, 0]] },
  { id: 'run', name: 'Biegnąca', hint: 'Szybkie nuty po skali — dużo ruchu.', bars: [[[0, 1, 0], [1, 1, 1], [2, 2, 2], [4, 1, 4], [5, 1, 2], [6, 2, 4], [8, 2, 5], [10, 2, 4], [12, 4, 2]], [[0, 2, 4], [2, 1, 2], [3, 1, 1], [4, 4, 0], [8, 1, 0], [9, 1, 1], [10, 2, 2], [12, 4, 4]]], end: [[0, 2, 4], [2, 1, 2], [3, 1, 1], [4, 12, 0]] },
  { id: 'slow', name: 'Wolna, smutna', hint: 'Bardzo długie nuty — dobre pod wokal.', bars: [[[0, 8, 4], [8, 8, 2]], [[0, 12, 1], [12, 4, 0]]], end: [[0, 16, 0]] },
  { id: 'high', name: 'Wysoka kontra', hint: 'Krótkie odpowiedzi w drugiej połowie taktu.', bars: [[[8, 2, 7], [10, 2, 4], [12, 4, 5]], [[8, 2, 4], [10, 2, 5], [12, 4, 7]]], end: [[8, 8, 7]] },
];

export const BASS_STYLES: readonly LineStyle[] = [
  { id: 'roots', name: 'Długie nuty', hint: 'Jedna długa nuta 808 na takt.', bars: [[[0, 15, 0]]] },
  { id: 'trap', name: 'Trap', hint: 'Długa nuta i podbicie na końcu taktu.', bars: [[[0, 9, 0], [10, 5, 0]], [[0, 9, 0], [10, 3, 0], [13, 3, 7, true]]] },
  { id: 'drill', name: 'Drill (ślizgi)', hint: 'Ślizgające się 808 — znak rozpoznawczy drillu.', bars: [[[0, 6, 0], [6, 4, 0], [10, 3, 4, true], [13, 3, 0, true]], [[0, 6, 0], [8, 4, 2, true], [12, 4, 0, true]]] },
  { id: 'bounce', name: 'Skoczny', hint: 'Krótkie, rytmiczne uderzenia.', bars: [[[0, 3, 0], [3, 3, 0], [8, 3, 0], [11, 5, 4]], [[0, 3, 0], [3, 3, 0], [8, 2, 0], [10, 2, 7], [12, 4, 4]]] },
  { id: 'boombap', name: 'Boom bap', hint: 'Bas chodzi razem ze stopą.', bars: [[[0, 4, 0], [7, 2, 0], [10, 4, 0]], [[0, 4, 0], [7, 2, 0], [10, 2, 0], [13, 3, 4]]] },
  { id: 'house', name: 'House', hint: 'Bas pomiędzy stopami.', bars: [[[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 2, 0]]] },
  { id: 'octaves', name: 'Oktawy', hint: 'Skoki o oktawę — disco, pop.', bars: [[[0, 2, 0], [2, 2, 7], [4, 2, 0], [6, 2, 7], [8, 2, 0], [10, 2, 7], [12, 2, 0], [14, 2, 7]]] },
  { id: 'lazy', name: 'Leniwy', hint: 'Mało nut, dużo miejsca.', bars: [[[0, 10, 0]], [[0, 6, 0], [10, 6, 4]]] },
];

export type IdeaKind = 'chords' | 'melody' | 'bass';
export const IDEA_STYLES: Record<IdeaKind, readonly Style[]> = { chords: CHORD_STYLES, melody: MELODY_STYLES, bass: BASS_STYLES };
export const DEFAULT_OCTAVE: Record<IdeaKind, number> = { chords: 3, melody: 4, bass: 0 };

/** Stopień akordu „zwinięty” wokół toniki, żeby melodia nie skakała o septymę. */
const fold = (d: number) => (d > 3 ? d - 7 : d);

function chordPart(key: ProjectKey, bars: readonly number[], style: ChordStyle, octave: number): IdeaNote[] {
  const low = 12 * (octave + 1) + key.root - 2;
  const out: IdeaNote[] = [];
  bars.forEach((deg, b) => {
    const degs = style.seventh ? [0, 2, 4, 6] : [0, 2, 4];
    // głosy zebrane w jednej oktawie (płynne przejścia między akordami), od najniższego
    const voices = degs.map((o) => {
      let p = degreePitch(key, deg + o, octave);
      while (p < low) p += 12;
      while (p >= low + 12) p -= 12;
      return p;
    });
    voices.sort((x, y) => x - y);
    if (voices.length < 4) voices.push(voices[0]! + 12);
    for (const [step, len, which] of style.hits) {
      for (const i of which ?? (style.seventh ? [0, 1, 2, 3] : [0, 1, 2])) {
        out.push({ pitch: voices[i % voices.length]!, start: b * BAR + step * TICKS_PER_STEP, length: len * TICKS_PER_STEP - 2, velocity: step === 0 ? 96 : 84 });
      }
    }
  });
  return out;
}

function linePart(key: ProjectKey, bars: readonly number[], style: LineStyle, octave: number, kind: 'melody' | 'bass', ending: boolean): IdeaNote[] {
  const out: IdeaNote[] = [];
  bars.forEach((deg, b) => {
    const last = b === bars.length - 1;
    const evs = last && ending && style.end ? style.end : style.bars[b % style.bars.length]!;
    const root = kind === 'bass' ? deg : fold(deg);
    for (const [step, len, off, slide] of evs) {
      let pitch = degreePitch(key, root + off, octave);
      if (kind === 'bass') while (pitch > 12 * (octave + 1) + 23) pitch -= 12;
      out.push({ pitch, start: b * BAR + step * TICKS_PER_STEP, length: len * TICKS_PER_STEP - (kind === 'bass' ? 0 : 2), velocity: step % 4 === 0 ? 100 : 88, ...(slide ? { slide: true } : {}) });
    }
  });
  return out;
}

/**
 * Nuty jednej 4-taktowej części (A = takty 1–4, B = takty 5–8 progresji).
 * Część B kończy frazę (melodia wraca na dźwięk akordu).
 */
export function buildIdea(kind: IdeaKind, styleId: string, progId: string, key: ProjectKey, part: 'A' | 'B' = 'A', octave = DEFAULT_OCTAVE[kind]): IdeaNote[] {
  const prog = PROGRESSIONS.find((p) => p.id === progId) ?? progressionsFor(key.mode)[0]!;
  const bars = part === 'A' ? prog.bars.slice(0, 4) : prog.bars.slice(4, 8);
  if (kind === 'chords') return chordPart(key, bars, CHORD_STYLES.find((s) => s.id === styleId) ?? CHORD_STYLES[0]!, octave);
  const list = kind === 'melody' ? MELODY_STYLES : BASS_STYLES;
  return linePart(key, bars, list.find((s) => s.id === styleId) ?? list[0]!, octave, kind, part === 'B');
}

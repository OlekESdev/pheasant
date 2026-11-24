import { describe, expect, it } from 'vitest';
import { addChannel, addNotes, removeChannel, removeNotes, replaceNotes, setKey, setSample, setSlices, updateNotes, updateSlice } from './commands';
import { createDefaultProject } from './defaultProject';
import {
  chordPitches,
  humanize,
  inScale,
  rollNotes,
  scaleStep,
  snapTick,
  snapToScale,
} from './theory';
import { MAX_STEPS, TICKS_PER_STEP, type Note, type ProjectDoc, type ProjectKey } from './types';
import { validateProject } from './validate';

const FMINOR: ProjectKey = { root: 5, mode: 'minor' };
const CMAJOR: ProjectKey = { root: 0, mode: 'major' };
const notesOf = (doc: ProjectDoc, ch: string) => doc.patterns[0]!.notes[ch]!;
const n = (id: string, pitch: number, start: number, length = 12, extra: Partial<Note> = {}): Note => ({ id, pitch, start, length, velocity: 100, ...extra });

describe('skale', () => {
  it('rozpoznaje nuty w F-moll', () => {
    // F G Ab Bb C Db Eb
    expect([65, 67, 68, 70, 72, 73, 75].every((p) => inScale(p, FMINOR))).toBe(true);
    expect([66, 69, 71, 74].some((p) => inScale(p, FMINOR))).toBe(false);
  });
  it('przyciąga do najbliższej nuty skali', () => {
    expect(snapToScale(66, FMINOR)).toBe(67); // F# → G
    expect(snapToScale(64, CMAJOR)).toBe(64);
    expect(inScale(snapToScale(61, CMAJOR), CMAJOR)).toBe(true);
  });
  it('kroki skali przechodzą przez oktawy', () => {
    expect(scaleStep(60, 2, CMAJOR)).toBe(64); // C → E
    expect(scaleStep(71, 1, CMAJOR)).toBe(72); // B → C
    expect(scaleStep(60, -1, CMAJOR)).toBe(59); // C → B
    expect(scaleStep(60, 7, CMAJOR)).toBe(72);
  });
});

describe('akordy', () => {
  it('triada na stopniach C-dur jest diatoniczna', () => {
    expect(chordPitches(60, 'triad', CMAJOR, true)).toEqual([60, 64, 67]); // C
    expect(chordPitches(62, 'triad', CMAJOR, true)).toEqual([62, 65, 69]); // Dm
    expect(chordPitches(71, 'triad', CMAJOR, true)).toEqual([71, 74, 77]); // B°
  });
  it('akord w F-moll: Fm7 i Db', () => {
    expect(chordPitches(65, 'seventh', FMINOR, true)).toEqual([65, 68, 72, 75]);
    expect(chordPitches(73, 'triad', FMINOR, true)).toEqual([73, 77, 80]);
  });
  it('bez blokady: interwały chromatyczne; power chord zawsze kwinta + oktawa', () => {
    expect(chordPitches(62, 'triad', CMAJOR, false)).toEqual([62, 66, 69]);
    expect(chordPitches(40, 'power', FMINOR, true)).toEqual([40, 47, 52]);
    expect(chordPitches(60, 'none', CMAJOR, true)).toEqual([60]);
  });
  it('każda nuta akordu z blokadą jest w skali', () => {
    for (let p = 48; p < 72; p++) {
      const root = snapToScale(p, FMINOR);
      for (const t of ['triad', 'seventh', 'ninth', 'sus2', 'sus4'] as const) {
        expect(chordPitches(root, t, FMINOR, true).every((x) => inScale(x, FMINOR))).toBe(true);
      }
    }
  });
});

describe('rolki, siatka, humanizacja', () => {
  it('rolka 1/32 przez ćwierćnutę daje 8 nut', () => {
    const r = rollNotes(0, 48, 6, 60, 100);
    expect(r).toHaveLength(8);
    expect(r.map((x) => x.start)).toEqual([0, 6, 12, 18, 24, 30, 36, 42]);
    expect(r[0]!.velocity).toBeLessThan(r[7]!.velocity);
  });
  it('triolowa rolka i odwrotny kierunek przeciągania', () => {
    const r = rollNotes(48, 24, 4, 60, 90, false);
    expect(r).toHaveLength(6);
    expect(r[0]!.start).toBe(24);
    expect(r.every((x) => x.velocity === 90)).toBe(true);
  });
  it('przyciąganie do siatki', () => {
    expect(snapTick(17, 12)).toBe(12);
    expect(snapTick(19, 12)).toBe(24);
    expect(snapTick(-5, 12)).toBe(0);
  });
  it('humanizacja jest delikatna, powtarzalna i nie wychodzi poza pattern', () => {
    const notes = Array.from({ length: 50 }, (_, i) => n(`a${i}`, 60, i * 12));
    const a = humanize(notes, 7, 64 * 12);
    const b = humanize(notes, 7, 64 * 12);
    expect(a).toEqual(b);
    a.forEach((x, i) => {
      expect(Math.abs(x.velocity - 100)).toBeLessThanOrEqual(12);
      expect(Math.abs(x.start - notes[i]!.start)).toBeLessThanOrEqual(1);
      expect(x.start).toBeGreaterThanOrEqual(0);
    });
    expect(a.some((x, i) => x.velocity !== notes[i]!.velocity)).toBe(true);
  });
});

describe('komendy nut', () => {
  const doc = createDefaultProject();
  const ch = 'ch-808';

  it('dodaje, sortuje, zmienia i usuwa nuty', () => {
    let d = addNotes(ch, [n('b', 41, 24), n('a', 29, 0)]).apply(doc);
    expect(notesOf(d, ch).map((x) => x.id)).toEqual(['a', 'b']);
    d = updateNotes(ch, [n('a', 31, 6, 48, { slide: true })]).apply(d);
    expect(notesOf(d, ch)[0]).toMatchObject({ pitch: 31, start: 6, length: 48, slide: true });
    d = removeNotes(ch, ['a']).apply(d);
    expect(notesOf(d, ch).map((x) => x.id)).toEqual(['b']);
  });

  it('przycina nuty do granic', () => {
    const max = MAX_STEPS * TICKS_PER_STEP;
    const d = addNotes(ch, [n('x', 200, max - 2, 999, { velocity: 999 })]).apply(doc);
    expect(notesOf(d, ch)[0]).toMatchObject({ pitch: 127, start: max - 2, length: 2, velocity: 127 });
  });

  it('nowy kanał ma pustą listę nut, usunięty znika z nut', () => {
    let d = addChannel({ name: 'Keys', kind: 'synth' }, 'ch-s').apply(doc);
    expect(notesOf(d, 'ch-s')).toEqual([]);
    d = removeChannel('ch-s').apply(addNotes('ch-s', [n('q', 60, 0)]).apply(d));
    expect(d.patterns[0]!.notes['ch-s']).toBeUndefined();
  });

  it('nuty do nieistniejącego kanału są ignorowane; zamiana wszystkich nut', () => {
    expect(addNotes('brak', [n('a', 60, 0)]).apply(doc)).toBe(doc);
    const d = replaceNotes(ch, [n('z', 30, 12)]).apply(addNotes(ch, [n('a', 29, 0)]).apply(doc));
    expect(notesOf(d, ch).map((x) => x.id)).toEqual(['z']);
  });

  it('zmiana tonacji', () => {
    expect(setKey({ root: 14, mode: 'major' }).apply(doc).key).toEqual({ root: 2, mode: 'major' });
  });
});

describe('sampler', () => {
  const doc = addChannel(
    {
      name: 'Soul',
      kind: 'sampler',
      sample: { source: { type: 'loop', style: 'soul', seed: 3, root: 5, mode: 'minor', bpm: 88, bars: 2 }, slices: [{ start: 0, pitch: 0, reverse: false }] },
    },
    'ch-smp',
  ).apply(createDefaultProject());
  const slicesOf = (d: ProjectDoc) => d.channels.find((c) => c.id === 'ch-smp')!.sample!.slices;

  it('kawałki są sortowane, unikalne i zawsze zaczynają się od 0', () => {
    const d = setSlices('ch-smp', [
      { start: 0.5, pitch: 0, reverse: false },
      { start: 0.25, pitch: 0, reverse: false },
      { start: 0.25, pitch: 3, reverse: false },
    ]).apply(doc);
    expect(slicesOf(d).map((s) => s.start)).toEqual([0, 0.25, 0.5]);
  });

  it('zmiana wysokości i odwrócenie pojedynczego kawałka', () => {
    let d = setSlices('ch-smp', [0, 0.25, 0.5, 0.75].map((start) => ({ start, pitch: 0, reverse: false }))).apply(doc);
    d = updateSlice('ch-smp', 2, { pitch: 5, reverse: true }).apply(d);
    expect(slicesOf(d)[2]).toEqual({ start: 0.5, pitch: 5, reverse: true });
    expect(updateSlice('ch-smp', 99, { pitch: 1 }).apply(d)).toEqual(d);
  });

  it('zmiana źródła próbki', () => {
    const d = setSample('ch-smp', { source: { type: 'import', id: 'abc', name: 'moja.wav' }, slices: [] }).apply(doc);
    expect(d.channels.find((c) => c.id === 'ch-smp')!.sample!.source).toEqual({ type: 'import', id: 'abc', name: 'moja.wav' });
    expect(slicesOf(d)).toEqual([{ start: 0, pitch: 0, reverse: false }]);
  });
});

describe('migracja i walidacja', () => {
  it('projekt w wersji 1 (bez nut) wczytuje się jako wersja 4', () => {
    const v1 = JSON.parse(JSON.stringify(createDefaultProject())) as Record<string, any>;
    v1['version'] = 1;
    delete v1['patterns'][0].notes;
    const fixed = validateProject(v1)!;
    expect(fixed.version).toBe(4);
    expect(fixed.patterns[0]!.notes['ch-kick']).toEqual([]);
  });

  it('naprawia błędne nuty i odrzuca sampler bez źródła', () => {
    const raw = JSON.parse(JSON.stringify(createDefaultProject())) as Record<string, any>;
    raw['patterns'][0].notes['ch-808'] = [{ id: 'a', pitch: 999, start: 5, length: -3 }, 'zła', { start: -10 }];
    raw['channels'].push({ id: 'smp', kind: 'sampler' });
    const fixed = validateProject(raw)!;
    expect(fixed.patterns[0]!.notes['ch-808']).toEqual([{ id: 'a', pitch: 127, start: 5, length: 1, velocity: 100 }]);
    expect(fixed.channels.some((c) => c.id === 'smp')).toBe(false);
  });

  it('zachowuje kanał samplera z pętlą', () => {
    const raw = JSON.parse(JSON.stringify(
      addChannel({ name: 'S', kind: 'sampler', sample: { source: { type: 'loop', style: 'guitar', seed: 1, root: 0, mode: 'major', bpm: 90, bars: 2 }, slices: [{ start: 0.5, pitch: 2, reverse: true }] } }, 'smp').apply(createDefaultProject()),
    ));
    const fixed = validateProject(raw)!;
    const s = fixed.channels.find((c) => c.id === 'smp')!.sample!;
    expect(s.source.type).toBe('loop');
    expect(s.slices).toEqual([{ start: 0, pitch: 0, reverse: false }, { start: 0.5, pitch: 2, reverse: true }]);
  });
});

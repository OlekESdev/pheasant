import { describe, expect, it } from 'vitest';
import {
  addBackgroundLoop,
  addClip,
  addLoopToPattern,
  addTransition,
  addLane,
  addPattern,
  duplicatePattern,
  removeChannel,
  removeClips,
  removeLane,
  removePattern,
  renamePattern,
  setLanePoints,
  setTrackCount,
  updateClips,
} from './commands';
import { createDefaultProject } from './defaultProject';
import { validateProject } from './validate';

describe('patterny', () => {
  const doc = createDefaultProject();
  it('nowy pattern jest pusty, ma kroki dla wszystkich kanałów i staje się aktywny', () => {
    const d = addPattern('p2').apply(doc);
    const p = d.patterns.find((x) => x.id === 'p2')!;
    expect(d.activePatternId).toBe('p2');
    expect(p.name).toBe('Pattern 2');
    expect(Object.keys(p.steps)).toEqual(doc.channels.map((c) => c.id));
    expect(Object.values(p.steps).every((s) => s.every((v) => v === 0))).toBe(true);
  });
  it('kopia ma te same uderzenia, ale niezależne', () => {
    const d = duplicatePattern('pat-1', 'p2').apply(doc);
    const copy = d.patterns.find((x) => x.id === 'p2')!;
    expect(copy.steps['ch-kick']).toEqual(doc.patterns[0]!.steps['ch-kick']);
    expect(copy.steps['ch-kick']).not.toBe(doc.patterns[0]!.steps['ch-kick']);
    expect(copy.name).toContain('kopia');
  });
  it('zmiana nazwy i usuwanie (ostatniego nie da się usunąć; klipy znikają)', () => {
    let d = renamePattern('pat-1', '  Refren  ').apply(doc);
    expect(d.patterns[0]!.name).toBe('Refren');
    expect(removePattern('pat-1').apply(d)).toBe(d);
    d = addPattern('p2').apply(d);
    d = addClip({ id: 'c2', patternId: 'p2', track: 1, start: 0, length: 16 }).apply(d);
    d = removePattern('p2').apply(d);
    expect(d.patterns).toHaveLength(1);
    expect(d.activePatternId).toBe('pat-1');
    expect(d.arrangement.clips.some((c) => c.id === 'c2')).toBe(false);
  });
});

describe('playlista', () => {
  const doc = createDefaultProject();
  it('domyślnie pattern 1 leży na początku utworu', () => {
    expect(doc.arrangement.clips).toEqual([{ id: 'clip-1', patternId: 'pat-1', track: 0, start: 0, length: 64 }]);
  });
  it('dodawanie, przesuwanie, przycinanie i usuwanie klipów', () => {
    let d = addClip({ id: 'c', patternId: 'pat-1', track: 99, start: -5, length: 16 }).apply(doc);
    expect(d.arrangement.clips.find((c) => c.id === 'c')).toMatchObject({ track: 7, start: 0 });
    d = updateClips([{ id: 'c', patternId: 'pat-1', track: 2, start: 32, length: 0 }]).apply(d);
    expect(d.arrangement.clips.find((c) => c.id === 'c')).toMatchObject({ track: 2, start: 32, length: 1 });
    d = removeClips(['c']).apply(d);
    expect(d.arrangement.clips).toHaveLength(1);
    expect(addClip({ id: 'z', patternId: 'brak', track: 0, start: 0, length: 16 }).apply(doc)).toBe(doc);
  });
  it('liczba ścieżek nie spada poniżej używanych', () => {
    let d = addClip({ id: 'c', patternId: 'pat-1', track: 6, start: 0, length: 16 }).apply(doc);
    d = setTrackCount(2).apply(d);
    expect(d.arrangement.tracks).toBe(7);
    expect(setTrackCount(100).apply(doc).arrangement.tracks).toBe(32);
  });
});

describe('linie automatyzacji', () => {
  const doc = createDefaultProject();
  it('punkty są sortowane, przycięte i bez duplikatów kroków', () => {
    let d = addLane({ kind: 'channel', channelId: 'ch-808', param: 'volume' }, 'L').apply(doc);
    d = setLanePoints('L', [
      { step: 32, value: 2 },
      { step: 0, value: 0.5 },
      { step: 32, value: 0.25 },
    ]).apply(d);
    expect(d.arrangement.lanes[0]!.points).toEqual([
      { step: 0, value: 0.5 },
      { step: 32, value: 0.25 },
    ]);
    expect(removeLane('L').apply(d).arrangement.lanes).toEqual([]);
  });
  it('usunięcie kanału usuwa jego automatyzację', () => {
    let d = addLane({ kind: 'channel', channelId: 'ch-808', param: 'pan' }, 'L').apply(doc);
    d = removeChannel('ch-808').apply(d);
    expect(d.arrangement.lanes).toEqual([]);
  });
  it('linia dla nieistniejącego kanału nie powstaje', () => {
    expect(addLane({ kind: 'channel', channelId: 'xx', param: 'pan' }).apply(doc)).toBe(doc);
  });
});

describe('migracja v3 → v4', () => {
  it('stary projekt dostaje playlistę z aktywnym patternem', () => {
    const raw = JSON.parse(JSON.stringify(createDefaultProject())) as Record<string, any>;
    raw['version'] = 3;
    delete raw['arrangement'];
    const d = validateProject(raw)!;
    expect(d.version).toBe(4);
    expect(d.arrangement.clips).toHaveLength(1);
    expect(d.arrangement.clips[0]).toMatchObject({ patternId: 'pat-1', start: 0, length: 64 });
  });
  it('odrzuca klipy z nieistniejącym patternem i linie z nieistniejącym kanałem', () => {
    const raw = JSON.parse(JSON.stringify(createDefaultProject())) as Record<string, any>;
    raw['arrangement'].clips.push({ id: 'x', patternId: 'nie-ma', track: 0, start: 0, length: 16 });
    raw['arrangement'].lanes.push({ id: 'l', target: { kind: 'channel', channelId: 'nie-ma', param: 'volume' }, points: [] });
    raw['arrangement'].lanes.push({ id: 'm', target: { kind: 'master', param: 'volume' }, points: [{ step: 3, value: 9 }] });
    const d = validateProject(raw)!;
    expect(d.arrangement.clips).toHaveLength(1);
    expect(d.arrangement.lanes.map((l) => l.id)).toEqual(['m']);
    expect(d.arrangement.lanes[0]!.points).toEqual([{ step: 3, value: 1 }]);
  });
});

describe('pętla w tle', () => {
  it('układa klipy jeden za drugim od początku do końca utworu na wolnej ścieżce', () => {
    const doc = createDefaultProject();
    const input = { name: 'Pętla', kind: 'sampler' as const, sample: { source: { type: 'loop' as const, style: 'soul' as const, seed: 1, root: 0, mode: 'minor' as const, bpm: 140, bars: 2 }, slices: [{ start: 0, pitch: 0, reverse: false }] }, note: 48 };
    const d = addBackgroundLoop(input, 32, 64, 'ch-bg').apply(doc);
    const mine = d.arrangement.clips.filter((c) => c.channelId === 'ch-bg');
    expect(d.channels.some((c) => c.id === 'ch-bg')).toBe(true);
    expect(mine.map((c) => c.start)).toEqual([0, 32]);
    expect(mine.every((c) => c.length === 32)).toBe(true);
    const used = Math.max(...doc.arrangement.clips.map((c) => c.track)) + 1;
    expect(mine[0]!.track).toBe(Math.min(doc.arrangement.tracks - 1, used));
  });
});

describe('pętla w patternie', () => {
  it('uderza całą pętlę na początku patternu i co jej długość', () => {
    const doc = createDefaultProject();
    const input = { name: 'Pętla', kind: 'sampler' as const, sample: { source: { type: 'loop' as const, style: 'soul' as const, seed: 1, root: 0, mode: 'minor' as const, bpm: 140, bars: 2 }, slices: [{ start: 0, pitch: 0, reverse: false }] }, note: 48 };
    const d = addLoopToPattern(input, 32, 'ch-lp').apply(doc);
    const pat = d.patterns.find((p) => p.id === d.activePatternId)!;
    const hits = (pat.steps['ch-lp'] ?? []).flatMap((v, i) => (v > 0 ? [i] : []));
    expect(hits).toEqual(Array.from({ length: Math.ceil(pat.length / 32) }, (_, k) => k * 32));
  });
});

describe('płynne przejścia', () => {
  it('wyciszenie przed klipem tworzy linię głośności mastera, która wraca do pełna w granicy', () => {
    const d = addTransition('fadeOut', 64, 16, 'l1').apply(createDefaultProject());
    const lane = d.arrangement.lanes.find((l) => l.id === 'l1')!;
    expect(lane.target).toEqual({ kind: 'master', param: 'volume' });
    expect(lane.points).toEqual([{ step: 48, value: 1 }, { step: 63.75, value: 0 }, { step: 64, value: 1 }]);
  });
  it('zamulenie używa filtra mastera, a drugie przejście dopisuje się do tej samej linii', () => {
    let d = addTransition('filterOut', 64, 16, 'f1').apply(createDefaultProject());
    d = addTransition('filterOut', 128, 16, 'f2').apply(d);
    const lanes = d.arrangement.lanes.filter((l) => l.target.kind === 'master' && l.target.param === 'filter');
    expect(lanes).toHaveLength(1);
    expect(lanes[0]!.points).toHaveLength(6);
    expect(validateProject(JSON.parse(JSON.stringify(d)))!.arrangement.lanes[0]!.target).toEqual({ kind: 'master', param: 'filter' });
  });
  it('nowe przejście w tym samym miejscu zastępuje stare punkty', () => {
    let d = addTransition('dip', 64, 16, 'a').apply(createDefaultProject());
    d = addTransition('fadeOut', 64, 16, 'b').apply(d);
    const lane = d.arrangement.lanes.find((l) => l.target.kind === 'master' && l.target.param === 'volume')!;
    expect(lane.points.some((p) => p.value === 0.45)).toBe(false);
  });
});

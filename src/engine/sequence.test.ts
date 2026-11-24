import { describe, expect, it } from 'vitest';
import { addClip, addLane, addNotes, addPattern, setLanePoints, setStep, setChannelProps } from '../project/commands';
import { createDefaultProject } from '../project/defaultProject';
import type { ProjectDoc } from '../project/types';
import { autoToCutoff, autoToGain, automationAt, eventsAt, laneValueAt, loopLength, slicesAt, songLength } from './sequence';

function songDoc(): ProjectDoc {
  let d = createDefaultProject();
  // drugi pattern (1 takt) z jednym kickiem na kroku 4
  d = addPattern('pat-2', 'B').apply(d);
  d = { ...d, patterns: d.patterns.map((p) => (p.id === 'pat-2' ? { ...p, length: 16 } : p)) };
  d = setStep('ch-kick', 4, 100).apply(d);
  d = { ...d, activePatternId: 'pat-1', arrangement: { tracks: 8, clips: [], lanes: [] } };
  return d;
}

describe('sekwencja: tryb patternu', () => {
  it('gra aktywny pattern i zapętla go', () => {
    const d = createDefaultProject();
    expect(loopLength(d, 'pattern')).toBe(64);
    const ev = eventsAt(d, 'pattern', 0);
    expect(ev.some((e) => e.channel.id === 'ch-kick')).toBe(true);
    expect(slicesAt(d, 'pattern', 70)[0]!.step).toBe(6);
  });

  it('wyciszony kanał nie gra; solo gra tylko wybrane', () => {
    let d = setChannelProps('ch-kick', { mute: true }).apply(createDefaultProject());
    expect(eventsAt(d, 'pattern', 0).some((e) => e.channel.id === 'ch-kick')).toBe(false);
    d = setChannelProps('ch-hat', { solo: true }).apply(createDefaultProject());
    expect(eventsAt(d, 'pattern', 0).every((e) => e.channel.id === 'ch-hat')).toBe(true);
  });

  it('nuty z piano rolla mają przesunięcie w ticku i długość', () => {
    const d = addNotes('ch-808', [{ id: 'x', pitch: 30, start: 14, length: 30, velocity: 80, slide: true }]).apply(createDefaultProject());
    const ev = eventsAt(d, 'pattern', 1).filter((e) => e.lengthTicks !== null);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ pitch: 30, offsetTicks: 2, lengthTicks: 30, velocity: 0.8, slide: true });
  });
});

describe('sekwencja: tryb utworu', () => {
  it('pusty utwór ma 1 takt ciszy', () => {
    const d = songDoc();
    expect(songLength(d)).toBe(16);
    expect(eventsAt(d, 'song', 0)).toEqual([]);
  });

  it('klipy grają w swoich miejscach, długość utworu do pełnego taktu', () => {
    let d = songDoc();
    d = addClip({ id: 'a', patternId: 'pat-2', track: 0, start: 16, length: 16 }).apply(d);
    d = addClip({ id: 'b', patternId: 'pat-2', track: 1, start: 40, length: 3 }).apply(d);
    expect(songLength(d)).toBe(48);
    const kickAt = (pos: number) => eventsAt(d, 'song', pos).some((e) => e.channel.id === 'ch-kick');
    expect(kickAt(4)).toBe(false); // przed klipem
    expect(kickAt(20)).toBe(true); // 16 + 4
    expect(kickAt(44)).toBe(false); // klip b ma tylko 3 kroki
  });

  it('dłuższy klip zapętla pattern; nakładające się klipy grają razem', () => {
    let d = songDoc();
    d = addClip({ id: 'a', patternId: 'pat-2', track: 0, start: 0, length: 48 }).apply(d);
    d = addClip({ id: 'b', patternId: 'pat-2', track: 1, start: 16, length: 16 }).apply(d);
    expect(slicesAt(d, 'song', 36).map((s) => s.step)).toEqual([4]);
    expect(slicesAt(d, 'song', 20).map((s) => s.step)).toEqual([4, 4]);
    expect(eventsAt(d, 'song', 20).filter((e) => e.channel.id === 'ch-kick')).toHaveLength(2);
  });
});

describe('automatyzacja', () => {
  it('interpolacja liniowa między punktami, stała przed i po', () => {
    const pts = [
      { step: 16, value: 0 },
      { step: 32, value: 1 },
    ];
    expect(laneValueAt(pts, 0)).toBe(0);
    expect(laneValueAt(pts, 24)).toBeCloseTo(0.5, 9);
    expect(laneValueAt(pts, 100)).toBe(1);
    expect(laneValueAt([], 5)).toBeNull();
  });

  it('wartości linii projektu w kroku utworu', () => {
    let d = songDoc();
    d = addLane({ kind: 'channel', channelId: 'ch-808', param: 'filter' }, 'L1').apply(d);
    d = addLane({ kind: 'master', param: 'volume' }, 'L2').apply(d);
    d = setLanePoints('L1', [{ step: 0, value: 0 }, { step: 64, value: 1 }]).apply(d);
    const a = automationAt(d, 32);
    expect(a.get('ch-808:filter')).toBeCloseTo(0.5, 9);
    expect(a.has('master:volume')).toBe(false); // brak punktów = neutralnie
  });

  it('przeliczenia na parametry dźwięku', () => {
    expect(autoToGain(1)).toBe(1);
    expect(autoToGain(0.5)).toBe(0.25);
    expect(autoToCutoff(0)).toBe(100);
    expect(autoToCutoff(1)).toBeCloseTo(20000, 6);
  });
});

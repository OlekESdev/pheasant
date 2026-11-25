import { describe, expect, it } from 'vitest';
import { validateProject } from '../project/validate';
import { detectKey, drumPresetFor, melodicPresetFor, songToProject } from './toProject';
import type { ImportedSong } from './song';

const n = (tick: number, pitch: number, dur = 24, vel = 100) => ({ tick, dur, pitch, vel });

describe('import → projekt', () => {
  it('perkusja GM trafia do osobnych kanałów jako kratki, melodia jako nuty', () => {
    const song: ImportedSong = {
      name: 'beat.mid',
      bpm: 92.4,
      ppq: 96,
      tracks: [
        { name: 'Perkusja', drum: true, gm: true, notes: [n(0, 36), n(96, 38), n(192, 36), n(288, 38), n(0, 42, 12, 60), n(48, 42, 12, 60)] },
        { name: 'Piano', drum: false, program: 0, notes: [n(0, 60, 192), n(0, 63, 192), n(0, 67, 192)] },
        { name: 'Bass', drum: false, program: 33, notes: [n(0, 29, 96)] },
      ],
    };
    const doc = songToProject(song);
    expect(doc.bpm).toBe(92);
    expect(doc.name).toBe('beat');
    expect(doc.channels.map((c) => c.name)).toEqual(['Kick', 'Snare', 'Hi-hat', 'Piano', 'Bass']);
    const p = doc.patterns[0]!;
    expect(p.length).toBe(16);
    expect(p.steps['ch-1']!.slice(0, 16).map((v) => (v ? 1 : 0)).join('')).toBe('1000000010000000');
    expect(p.steps['ch-2']!.slice(0, 16).map((v) => (v ? 1 : 0)).join('')).toBe('0000100000001000');
    expect(p.steps['ch-3']![0]).toBe(60);
    expect(p.steps['ch-3']![2]).toBe(60);
    // ćwierćnuta (96 ticków przy ppq 96) = 4 kroki = 48 naszych ticków; 192 → 96
    expect(p.notes['ch-4']!.map((x) => [x.pitch, x.start, x.length])).toEqual([
      [60, 0, 96],
      [63, 0, 96],
      [67, 0, 96],
    ]);
    expect(doc.channels[4]!.kind).toBe('bass808');
    expect(validateProject(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });

  it('długi utwór dzieli na patterny po 4 takty, powtórzenia łączy w jeden pattern', () => {
    const bar = 384;
    const kicks = Array.from({ length: 16 }, (_, b) => n(b * bar, 36));
    const fill = [n(12 * bar + 96, 38)];
    const doc = songToProject({ name: 'x', bpm: 140, ppq: 96, tracks: [{ name: 'Perkusja', drum: true, gm: true, notes: [...kicks, ...fill] }] });
    expect(doc.arrangement.clips.map((c) => [c.start, c.patternId])).toEqual([
      [0, 'pat-1'],
      [64, 'pat-1'],
      [128, 'pat-1'],
      [192, 'pat-2'],
    ]);
    expect(doc.patterns).toHaveLength(2);
  });

  it('rozpoznaje tonację z melodii', () => {
    const fMinor = [65, 68, 72, 63, 67, 70, 65, 72, 60, 68].map((p, i) => n(i * 96, p, 96));
    expect(detectKey([{ name: 'k', drum: false, notes: fMinor }])).toEqual({ root: 5, mode: 'minor' });
    const cMajor = [60, 64, 67, 72, 65, 69, 67, 71, 74, 60].map((p, i) => n(i * 96, p, 96));
    expect(detectKey([{ name: 'k', drum: false, notes: cMajor }])).toEqual({ root: 0, mode: 'major' });
  });

  it('dobiera brzmienia', () => {
    expect(drumPresetFor(36).preset).toBe('kick-trap-punch');
    expect(drumPresetFor(46).name).toBe('Open Hat');
    expect(melodicPresetFor({ name: 'Strings', drum: false, notes: [n(0, 60)] })).toBe('syn-pad-warm');
    expect(melodicPresetFor({ name: 'x', drum: false, notes: [n(0, 30)] })).toBe('808-trap-long');
    expect(melodicPresetFor({ name: 'x', drum: false, program: 81, notes: [n(0, 72)] })).toBe('syn-lead');
  });
});

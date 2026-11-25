import { describe, expect, it } from 'vitest';
import { isFlp, looksLikeDrum, parseFlp } from './flp';

/** Buduje minimalny plik .flp z listy zdarzeń. */
export function buildFlp(events: number[], ppq = 96): Uint8Array {
  const head = [0x46, 0x4c, 0x68, 0x64, 6, 0, 0, 0, 0, 0, 2, 0, ppq & 255, ppq >> 8];
  const len = events.length;
  return new Uint8Array([...head, 0x46, 0x4c, 0x64, 0x74, len & 255, (len >> 8) & 255, (len >> 16) & 255, 0, ...events]);
}
const word = (id: number, v: number) => [id, v & 255, v >> 8];
const dword = (id: number, v: number) => [id, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
const utf16 = (id: number, s: string) => {
  const b = [...s].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8]).concat([0, 0]);
  return [id, b.length, ...b];
};
const note = (tick: number, ch: number, len: number, key: number, vel = 100) => {
  const b = new Uint8Array(24);
  const v = new DataView(b.buffer);
  v.setUint32(0, tick, true);
  v.setUint16(6, ch, true);
  v.setUint32(8, len, true);
  v.setUint16(12, key, true);
  b[21] = vel;
  return [...b];
};

describe('import FL Studio', () => {
  it('czyta tempo, nazwy kanałów i nuty z kolejnych patternów', () => {
    const notes1 = [...note(0, 0, 24, 60), ...note(96, 0, 24, 60), ...note(0, 1, 192, 41)];
    const notes2 = [...note(0, 2, 96, 72)];
    const ev = [
      ...dword(156, 142000),
      ...word(64, 0),
      ...utf16(203, 'Kick'),
      ...word(64, 1),
      ...utf16(203, '808 Mafia'),
      ...word(64, 2),
      ...utf16(196, 'C:\\Samples\\Keys\\Rhodes C.wav'),
      ...word(65, 1),
      224,
      notes1.length,
      1,
      ...notes1,
      ...word(65, 2),
      224,
      notes2.length,
      ...notes2,
    ];
    // długość 72 bajty zapisujemy jako varint: 72 < 128, więc jeden bajt; poprawiamy powyższe zdarzenie
    const fixed = ev.slice();
    const i = fixed.indexOf(224);
    fixed.splice(i + 1, 2, notes1.length);
    const song = parseFlp(buildFlp(fixed), 'beat.flp');
    expect(song.bpm).toBe(142);
    expect(song.tracks.map((t) => [t.name, t.drum])).toEqual([
      ['Kick', true],
      ['808 Mafia', false],
      ['Rhodes C', false],
    ]);
    expect(song.tracks[0]!.notes.map((n) => n.tick)).toEqual([0, 96]);
    // drugi pattern zaczyna się po pierwszym (zaokrąglone do taktu = 384 ticki)
    expect(song.tracks[2]!.notes[0]!.tick).toBe(384);
    expect(song.tracks[1]!.notes[0]).toMatchObject({ pitch: 41, dur: 192 });
  });
  it('rozpoznaje plik i perkusję po nazwie', () => {
    expect(isFlp(buildFlp([]))).toBe(true);
    expect(() => parseFlp(new Uint8Array(30))).toThrow();
    expect(looksLikeDrum('Hi Hat 02')).toBe(true);
    expect(looksLikeDrum('808 Kick')).toBe(false);
    expect(looksLikeDrum('Piano')).toBe(false);
  });
});

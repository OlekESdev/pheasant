import { describe, expect, it } from 'vitest';
import { isMidi, parseMidi } from './midi';

/** Mały generator plików MIDI do testów. */
export function buildMidi(tracks: number[][], ppq = 96): Uint8Array {
  const out: number[] = [];
  const u32 = (v: number) => out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
  out.push(...[0x4d, 0x54, 0x68, 0x64]);
  u32(6);
  out.push(0, tracks.length > 1 ? 1 : 0, 0, tracks.length, (ppq >> 8) & 255, ppq & 255);
  for (const t of tracks) {
    out.push(...[0x4d, 0x54, 0x72, 0x6b]);
    u32(t.length + 4);
    out.push(...t, 0, 0xff, 0x2f, 0);
  }
  return new Uint8Array(out);
}
const name = (s: string) => [0, 0xff, 0x03, s.length, ...[...s].map((c) => c.charCodeAt(0))];

describe('import MIDI', () => {
  it('czyta tempo, nazwy, perkusję (kanał 10) i nuty z running status', () => {
    const conductor = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]; // 500000 µs = 120 BPM
    const piano = [...name('Piano'), 0, 0xc0, 0, 0, 0x90, 60, 100, 0, 64, 90, 96, 60, 0, 0, 64, 0, 0, 0x80, 67, 0];
    // brak note off dla 67 → zamknięte na końcu ścieżki
    const drums = [0, 0x99, 36, 110, 24, 0x89, 36, 0, 0, 0x99, 42, 80, 24, 42, 0];
    const song = parseMidi(buildMidi([[...conductor, ...piano, 96, 0x90, 67, 70], drums]), 'test');
    expect(song.bpm).toBe(120);
    expect(song.ppq).toBe(96);
    const p = song.tracks.find((t) => t.name === 'Piano')!;
    expect(p.drum).toBe(false);
    expect(p.program).toBe(0);
    expect(p.notes.map((n) => [n.tick, n.dur, n.pitch])).toEqual([
      [0, 96, 60],
      [0, 96, 64],
      [192, 1, 67],
    ]);
    const d = song.tracks.find((t) => t.drum)!;
    expect(d.notes.map((n) => [n.tick, n.pitch, n.vel])).toEqual([
      [0, 36, 110],
      [24, 42, 80],
    ]);
  });
  it('rozpoznaje plik MIDI i odrzuca inne', () => {
    expect(isMidi(buildMidi([[]]))).toBe(true);
    expect(isMidi(new Uint8Array([1, 2, 3]))).toBe(false);
    expect(() => parseMidi(new Uint8Array(20))).toThrow();
  });
});

import { describe, expect, it } from 'vitest';
import { decodeWav24, encodeWav24 } from './wav';

describe('WAV 24-bit', () => {
  it('ma poprawny nagłówek', () => {
    const buf = encodeWav24([new Float32Array(10), new Float32Array(10)], 44100);
    const v = new DataView(buf);
    const tag = (o: number) => String.fromCharCode(...new Uint8Array(buf, o, 4));
    expect(tag(0)).toBe('RIFF');
    expect(tag(8)).toBe('WAVE');
    expect(v.getUint16(22, true)).toBe(2);
    expect(v.getUint32(24, true)).toBe(44100);
    expect(v.getUint16(34, true)).toBe(24);
    expect(v.getUint32(40, true)).toBe(60);
    expect(buf.byteLength).toBe(104);
    expect(v.getUint32(4, true)).toBe(buf.byteLength - 8);
  });

  it('zapisuje i odczytuje próbki z dokładnością 24 bitów', () => {
    const l = new Float32Array([0, 0.5, -0.5, 1, -1, 0.123456, 2, -3]);
    const r = new Float32Array([0.25, -0.25, 0, 0, 0, -0.987654, 0, 0]);
    const { sampleRate, channels } = decodeWav24(encodeWav24([l, r], 48000));
    expect(sampleRate).toBe(48000);
    for (let i = 0; i < l.length; i++) {
      expect(channels[0]![i]).toBeCloseTo(Math.max(-1, Math.min(1, l[i]!)), 6);
      expect(channels[1]![i]).toBeCloseTo(r[i]!, 6);
    }
  });

  it('nieparzysta liczba bajtów danych dostaje wyrównanie', () => {
    const buf = encodeWav24([new Float32Array(1)], 44100);
    expect(buf.byteLength % 2).toBe(0);
    expect(new DataView(buf).getUint32(40, true)).toBe(3);
  });
});

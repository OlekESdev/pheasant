import { describe, expect, it } from 'vitest';
import { muxOggOpus, oggCrc, resample } from './ogg';

const pagesOf = (b: Uint8Array) => {
  const out: { flags: number; granule: bigint; seq: number; segs: number; crcOk: boolean; size: number }[] = [];
  let o = 0;
  while (o < b.length) {
    expect(String.fromCharCode(...b.subarray(o, o + 4))).toBe('OggS');
    const v = new DataView(b.buffer, b.byteOffset + o);
    const segs = b[o + 26]!;
    let body = 0;
    for (let i = 0; i < segs; i++) body += b[o + 27 + i]!;
    const size = 27 + segs + body;
    const copy = b.slice(o, o + size);
    const crc = new DataView(copy.buffer).getUint32(22, true);
    new DataView(copy.buffer).setUint32(22, 0, true);
    out.push({ flags: b[o + 5]!, granule: v.getBigInt64(6, true), seq: v.getUint32(18, true), segs, crcOk: oggCrc(copy) === crc, size });
    o += size;
  }
  return out;
};

describe('OGG/Opus', () => {
  it('CRC zgodne ze wzorcem Ogg', () => {
    expect(oggCrc(new TextEncoder().encode('123456789'))).toBe(0x89a1897f);
  });
  it('strony: nagłówki, kolejność, granule, koniec strumienia', () => {
    const packets = Array.from({ length: 600 }, (_, i) => ({ data: new Uint8Array(100 + (i % 300)).fill(i & 255), samples: 960 }));
    const file = muxOggOpus(packets, { channels: 2, preSkip: 312, inputRate: 44100, totalSamples: 600 * 960 - 500 });
    const pages = pagesOf(file);
    expect(pages[0]!.flags).toBe(2);
    expect(String.fromCharCode(...file.subarray(28, 36))).toBe('OpusHead');
    expect(pages.at(-1)!.flags).toBe(4);
    expect(pages.at(-1)!.granule).toBe(BigInt(312 + 600 * 960 - 500));
    expect(pages.every((p) => p.crcOk && p.segs <= 255)).toBe(true);
    expect(pages.map((p) => p.seq)).toEqual(pages.map((_, i) => i));
    for (let i = 3; i < pages.length; i++) expect(pages[i]!.granule).toBeGreaterThanOrEqual(pages[i - 1]!.granule);
  });
  it('zmiana częstotliwości zachowuje ton', () => {
    const x = Float32Array.from({ length: 44100 }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / 44100));
    const y = resample(x, 44100, 48000);
    expect(y.length).toBe(48000);
    for (const i of [1000, 20000, 40000]) expect(y[i]).toBeCloseTo(Math.sin((2 * Math.PI * 1000 * i) / 48000), 2);
  });
});

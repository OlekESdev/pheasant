// Plik OGG z dźwiękiem Opus (RFC 7845): nagłówki OpusHead/OpusTags i strony Ogg z sumą kontrolną CRC32.

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    t[i] = r >>> 0;
  }
  return t;
})();

export function oggCrc(data: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < data.length; i++) crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ data[i]!) & 0xff]!) >>> 0;
  return crc >>> 0;
}

export function opusHead(channels: number, preSkip: number, inputRate: number): Uint8Array {
  const b = new Uint8Array(19);
  const v = new DataView(b.buffer);
  b.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64]); // OpusHead
  b[8] = 1;
  b[9] = channels;
  v.setUint16(10, preSkip, true);
  v.setUint32(12, inputRate, true);
  v.setInt16(16, 0, true);
  b[18] = 0;
  return b;
}

export function opusTags(vendor = 'Sluchaj Bazancie'): Uint8Array {
  const vend = new TextEncoder().encode(vendor);
  const b = new Uint8Array(8 + 4 + vend.length + 4);
  const v = new DataView(b.buffer);
  b.set([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73]); // OpusTags
  v.setUint32(8, vend.length, true);
  b.set(vend, 12);
  v.setUint32(12 + vend.length, 0, true);
  return b;
}

function page(packets: Uint8Array[], granule: bigint, serial: number, seq: number, flags: number): Uint8Array {
  const lacing: number[] = [];
  for (const p of packets) {
    let n = p.length;
    while (n >= 255) {
      lacing.push(255);
      n -= 255;
    }
    lacing.push(n);
  }
  const body = packets.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(27 + lacing.length + body);
  const v = new DataView(out.buffer);
  out.set([0x4f, 0x67, 0x67, 0x53]); // OggS
  out[4] = 0;
  out[5] = flags;
  v.setBigInt64(6, granule, true);
  v.setUint32(14, serial, true);
  v.setUint32(18, seq, true);
  out[26] = lacing.length;
  out.set(lacing, 27);
  let o = 27 + lacing.length;
  for (const p of packets) {
    out.set(p, o);
    o += p.length;
  }
  v.setUint32(22, oggCrc(out), true);
  return out;
}

export interface OpusPacket {
  data: Uint8Array;
  /** Długość ramki w próbkach przy 48 kHz. */
  samples: number;
}

/**
 * Składa plik .ogg. `totalSamples` (48 kHz, bez pre-skip) pozwala odtwarzaczowi uciąć dopełnienie
 * ostatniej ramki — plik kończy się dokładnie tam, gdzie nagranie.
 */
export function muxOggOpus(packets: readonly OpusPacket[], opts: { channels: number; preSkip: number; inputRate: number; totalSamples: number; serial?: number }): Uint8Array {
  const serial = opts.serial ?? 0x5b42a11e;
  const pages: Uint8Array[] = [page([opusHead(opts.channels, opts.preSkip, opts.inputRate)], 0n, serial, 0, 0x02), page([opusTags()], 0n, serial, 1, 0)];
  let seq = 2;
  let granule = opts.preSkip;
  const end = opts.preSkip + opts.totalSamples;
  let batch: Uint8Array[] = [];
  let segs = 0;
  for (let i = 0; i < packets.length; i++) {
    const p = packets[i]!;
    const need = Math.floor(p.data.length / 255) + 1;
    if (segs + need > 255 && batch.length) {
      pages.push(page(batch, BigInt(Math.min(granule, end)), serial, seq++, 0));
      batch = [];
      segs = 0;
    }
    batch.push(p.data);
    segs += need;
    granule += p.samples;
  }
  pages.push(page(batch, BigInt(Math.min(granule, end)), serial, seq, 0x04));
  const total = pages.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of pages) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Zmiana częstotliwości próbkowania (interpolacja sześcienna) — Opus pracuje w 48 kHz. */
export function resample(x: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return x.slice();
  const n = Math.floor((x.length * to) / from);
  const out = new Float32Array(n);
  const step = from / to;
  for (let i = 0; i < n; i++) {
    const t = i * step;
    const k = Math.floor(t);
    const f = t - k;
    const p0 = x[k - 1] ?? x[k] ?? 0;
    const p1 = x[k] ?? 0;
    const p2 = x[k + 1] ?? p1;
    const p3 = x[k + 2] ?? p2;
    out[i] = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  }
  return out;
}

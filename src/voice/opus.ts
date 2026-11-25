// Kodowanie OGG (Opus) wbudowanym w Chromium koderem (WebCodecs) — bez dodatkowych bibliotek.

import { muxOggOpus, resample, type OpusPacket } from './ogg';

const RATE = 48000;

export async function opusSupported(): Promise<boolean> {
  try {
    if (typeof AudioEncoder === 'undefined') return false;
    const r = await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: RATE, numberOfChannels: 2, bitrate: 192000 });
    return !!r.supported;
  } catch {
    return false;
  }
}

/** Zwraca bajty pliku .ogg albo null, gdy koder nie jest dostępny. */
export async function encodeOggOpus(channels: readonly Float32Array[], sampleRate: number, bitrate = 192000): Promise<Uint8Array | null> {
  if (!(await opusSupported())) return null;
  const ch = channels.map((c) => resample(c, sampleRate, RATE));
  const n = ch[0]!.length;
  const packets: OpusPacket[] = [];
  let preSkip = 312;
  let failed: unknown = null;
  const enc = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      packets.push({ data, samples: Math.round(((chunk.duration ?? 20000) * RATE) / 1e6) });
      const desc = meta?.decoderConfig?.description;
      if (desc && packets.length === 1) {
        const b = ArrayBuffer.isView(desc) ? new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength) : new Uint8Array(desc);
        if (b.length >= 12 && b[0] === 0x4f) preSkip = b[10]! | (b[11]! << 8);
      }
    },
    error: (e) => {
      failed = e;
    },
  });
  enc.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: ch.length, bitrate });
  const FRAME = RATE; // podajemy po sekundzie
  for (let pos = 0; pos < n; pos += FRAME) {
    const len = Math.min(FRAME, n - pos);
    const planar = new Float32Array(len * ch.length);
    ch.forEach((c, i) => planar.set(c.subarray(pos, pos + len), i * len));
    const data = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: len, numberOfChannels: ch.length, timestamp: Math.round((pos / RATE) * 1e6), data: planar });
    enc.encode(data);
    data.close();
  }
  await enc.flush();
  enc.close();
  if (failed) throw failed;
  return muxOggOpus(packets, { channels: ch.length, preSkip, inputRate: sampleRate, totalSamples: n });
}

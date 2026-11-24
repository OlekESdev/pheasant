// Zapis dźwięku do pliku WAV (PCM 24-bit, stereo). Bez bibliotek.

/** Koduje kanały (−1…1) jako WAV 24-bit. Wartości poza zakresem są przycinane. */
export function encodeWav24(channels: readonly Float32Array[], sampleRate: number): ArrayBuffer {
  const numCh = channels.length;
  if (numCh === 0) throw new Error('brak kanałów');
  const frames = channels[0]!.length;
  const blockAlign = numCh * 3;
  const dataBytes = frames * blockAlign;
  const pad = dataBytes % 2;
  const buf = new ArrayBuffer(44 + dataBytes + pad);
  const v = new DataView(buf);
  const ascii = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  ascii(0, 'RIFF');
  v.setUint32(4, 36 + dataBytes + pad, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, numCh, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * blockAlign, true);
  v.setUint16(32, blockAlign, true);
  v.setUint16(34, 24, true);
  ascii(36, 'data');
  v.setUint32(40, dataBytes, true);
  const out = new Uint8Array(buf);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < numCh; c++) {
      const x = channels[c]![i] ?? 0;
      const clamped = x > 1 ? 1 : x < -1 ? -1 : x;
      let n = Math.round(clamped * 8388607);
      if (n < 0) n += 0x1000000;
      out[o++] = n & 0xff;
      out[o++] = (n >> 8) & 0xff;
      out[o++] = (n >> 16) & 0xff;
    }
  }
  return buf;
}

/** Odczyt WAV 24-bit (do testów i porównań). */
export function decodeWav24(buf: ArrayBuffer): { sampleRate: number; channels: Float32Array[] } {
  const v = new DataView(buf);
  const numCh = v.getUint16(22, true);
  const sampleRate = v.getUint32(24, true);
  const dataBytes = v.getUint32(40, true);
  const frames = dataBytes / (numCh * 3);
  const channels = Array.from({ length: numCh }, () => new Float32Array(frames));
  const b = new Uint8Array(buf);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < numCh; c++) {
      let n = b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16);
      if (n & 0x800000) n -= 0x1000000;
      channels[c]![i] = n / 8388607;
      o += 3;
    }
  }
  return { sampleRate, channels };
}

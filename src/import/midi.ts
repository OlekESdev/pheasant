import type { ImportedNote, ImportedSong, ImportedTrack } from './song';

// Odczyt plików MIDI (Standard MIDI File, format 0 i 1). Bez bibliotek.

class Reader {
  pos = 0;
  constructor(private readonly b: Uint8Array) {}
  get left(): number {
    return this.b.length - this.pos;
  }
  u8(): number {
    if (this.pos >= this.b.length) throw new Error('koniec pliku');
    return this.b[this.pos++]!;
  }
  u16(): number {
    return (this.u8() << 8) | this.u8();
  }
  u32(): number {
    return ((this.u8() << 24) >>> 0) + (this.u8() << 16) + (this.u8() << 8) + this.u8();
  }
  str(n: number): string {
    let s = '';
    for (let i = 0; i < n; i++) s += String.fromCharCode(this.u8());
    return s;
  }
  varint(): number {
    let v = 0;
    for (let i = 0; i < 4; i++) {
      const c = this.u8();
      v = (v << 7) | (c & 0x7f);
      if (!(c & 0x80)) return v;
    }
    return v;
  }
  bytes(n: number): Uint8Array {
    if (n > this.left) throw new Error('uszkodzony plik');
    const out = this.b.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }
}

const latin = (b: Uint8Array) => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return String.fromCharCode(...b);
  }
};

export function isMidi(bytes: Uint8Array): boolean {
  return bytes.length > 14 && bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64;
}

export function parseMidi(bytes: Uint8Array, name = 'MIDI'): ImportedSong {
  const r = new Reader(bytes);
  if (r.str(4) !== 'MThd') throw new Error('to nie jest plik MIDI');
  const hlen = r.u32();
  const format = r.u16();
  const ntrks = r.u16();
  const division = r.u16();
  r.bytes(hlen - 6);
  if (format > 1) throw new Error('nieobsługiwany format MIDI');
  if (division & 0x8000) throw new Error('nieobsługiwany zapis czasu (SMPTE)');
  const ppq = division || 96;
  let tempo = 0;
  // ścieżki wynikowe: osobno dla każdego (ścieżka, kanał)
  const tracks: ImportedTrack[] = [];

  for (let t = 0; t < ntrks && r.left >= 8; t++) {
    const id = r.str(4);
    const len = r.u32();
    const data = r.bytes(Math.min(len, r.left));
    if (id !== 'MTrk') continue;
    const tr = new Reader(data);
    let tick = 0;
    let status = 0;
    let trackName = '';
    const programs = new Map<number, number>();
    const open = new Map<number, { tick: number; vel: number }>(); // klucz: kanał*128+wysokość
    const byChannel = new Map<number, ImportedNote[]>();
    const close = (ch: number, pitch: number, at: number) => {
      const k = ch * 128 + pitch;
      const o = open.get(k);
      if (!o) return;
      open.delete(k);
      const list = byChannel.get(ch) ?? [];
      list.push({ tick: o.tick, dur: Math.max(1, at - o.tick), pitch, vel: o.vel });
      byChannel.set(ch, list);
    };
    while (tr.left > 0) {
      tick += tr.varint();
      let b = tr.u8();
      if (b === 0xff) {
        const type = tr.u8();
        const l = tr.varint();
        const d = tr.bytes(l);
        if (type === 0x51 && l === 3 && !tempo) tempo = (d[0]! << 16) | (d[1]! << 8) | d[2]!;
        else if (type === 0x03 && !trackName) trackName = latin(d).trim();
        else if (type === 0x2f) break;
        continue;
      }
      if (b === 0xf0 || b === 0xf7) {
        tr.bytes(tr.varint());
        continue;
      }
      if (b & 0x80) status = b;
      else {
        if (!status) throw new Error('uszkodzony plik MIDI');
        tr.pos--;
        b = status;
      }
      const type = status & 0xf0;
      const ch = status & 0x0f;
      if (type === 0xc0 || type === 0xd0) {
        const v = tr.u8();
        if (type === 0xc0) programs.set(ch, v);
        continue;
      }
      const d1 = tr.u8();
      const d2 = tr.u8();
      if (type === 0x90 && d2 > 0) {
        close(ch, d1, tick);
        open.set(ch * 128 + d1, { tick, vel: d2 });
      } else if (type === 0x80 || (type === 0x90 && d2 === 0)) close(ch, d1, tick);
    }
    for (const k of [...open.keys()]) close(Math.floor(k / 128), k % 128, tick);
    for (const [ch, notes] of byChannel) {
      if (!notes.length) continue;
      notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);
      const program = programs.get(ch);
      tracks.push({ name: trackName || (ch === 9 ? 'Perkusja' : `Ścieżka ${tracks.length + 1}`), drum: ch === 9, gm: ch === 9, ...(program !== undefined ? { program } : {}), notes });
    }
  }
  const bpm = tempo ? Math.round((60_000_000 / tempo) * 10) / 10 : 120;
  return { name, bpm, ppq, tracks };
}

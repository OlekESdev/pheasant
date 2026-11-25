import type { ImportedNote, ImportedSong, ImportedTrack } from './song';

// Odczyt projektów FL Studio (.flp) — tylko to, co da się przenieść: tempo, nazwy kanałów i nuty z patternów.
// Brzmienia wtyczek FL Studio zostają w FL Studio; kanały dostają podobne dźwięki z naszej biblioteki.
// Format zdarzeń: bajt id; 0–63 → 1 bajt, 64–127 → 2 bajty, 128–191 → 4 bajty, 192–255 → długość (varint) + dane.

const EV = {
  channelNew: 64,
  patternNew: 65,
  tempoCoarse: 66,
  tempoFine: 93,
  tempo: 156,
  patternName: 193,
  title: 194,
  samplePath: 196,
  version: 199,
  pluginInternal: 201,
  pluginName: 203,
  notes: 224,
} as const;

export function isFlp(bytes: Uint8Array): boolean {
  return bytes.length >= 22 && bytes[0] === 0x46 && bytes[1] === 0x4c && bytes[2] === 0x68 && bytes[3] === 0x64;
}

function text(d: Uint8Array): string {
  // od FL 11.5 teksty są w UTF-16LE (co drugi bajt zero)
  let zeros = 0;
  for (let i = 1; i < d.length; i += 2) if (d[i] === 0) zeros++;
  const utf16 = d.length >= 2 && zeros >= Math.floor(d.length / 2) * 0.6;
  const s = new TextDecoder(utf16 ? 'utf-16le' : 'utf-8').decode(d);
  return s.replace(/\u0000+$/g, '').replace(/[\u0000-\u001f]/g, ' ').trim();
}

interface FlChannel {
  name: string;
  plugin: string;
  sample: string;
}

/** Rozpoznaje perkusję po nazwie kanału lub ścieżce sampla. */
export function looksLikeDrum(s: string): boolean {
  return /(kick|\bbd\b|snare|\bsd\b|clap|hat|\bhh\b|perc|rim|\btom|crash|ride|shaker|snap|cymbal|drum|stopa|werbel)/i.test(s) && !/808|bass/i.test(s);
}

export function parseFlp(bytes: Uint8Array, name = 'FL Studio'): ImportedSong {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (!isFlp(bytes)) throw new Error('to nie jest projekt FL Studio');
  const hlen = v.getUint32(4, true);
  const ppq = v.getUint16(8 + 4, true) || 96;
  let pos = 8 + hlen;
  if (String.fromCharCode(...bytes.subarray(pos, pos + 4)) !== 'FLdt') throw new Error('uszkodzony projekt FL Studio');
  pos += 8;

  let tempo = 0;
  let coarse = 0;
  let fine = 0;
  let title = '';
  const channels = new Map<number, FlChannel>();
  let curChannel = -1;
  const patterns: { id: number; name: string; notes: { ch: number; n: ImportedNote }[] }[] = [];
  let curPattern: (typeof patterns)[number] | null = null;
  const patternById = (id: number) => {
    let p = patterns.find((x) => x.id === id);
    if (!p) {
      p = { id, name: '', notes: [] };
      patterns.push(p);
    }
    return p;
  };

  let guard = 0;
  while (pos < bytes.length && guard++ < 2_000_000) {
    const id = bytes[pos++]!;
    let val = 0;
    let data: Uint8Array | null = null;
    if (id < 64) val = bytes[pos++] ?? 0;
    else if (id < 128) {
      if (pos + 2 > bytes.length) break;
      val = v.getUint16(pos, true);
      pos += 2;
    } else if (id < 192) {
      if (pos + 4 > bytes.length) break;
      val = v.getUint32(pos, true);
      pos += 4;
    } else {
      let len = 0;
      let shift = 0;
      for (let i = 0; i < 5; i++) {
        const b = bytes[pos++] ?? 0;
        len |= (b & 0x7f) << shift;
        shift += 7;
        if (!(b & 0x80)) break;
      }
      if (len < 0 || pos + len > bytes.length) break;
      data = bytes.subarray(pos, pos + len);
      pos += len;
    }
    switch (id) {
      case EV.tempo:
        tempo = val / 1000;
        break;
      case EV.tempoCoarse:
        coarse = val;
        break;
      case EV.tempoFine:
        fine = val;
        break;
      case EV.title:
        title = text(data!);
        break;
      case EV.channelNew:
        curChannel = val;
        channels.set(val, { name: '', plugin: '', sample: '' });
        break;
      case EV.pluginName:
        if (curChannel >= 0 && channels.has(curChannel) && !channels.get(curChannel)!.name) channels.get(curChannel)!.name = text(data!);
        break;
      case EV.pluginInternal:
        if (curChannel >= 0 && channels.has(curChannel)) channels.get(curChannel)!.plugin = text(data!);
        break;
      case EV.samplePath:
        if (curChannel >= 0 && channels.has(curChannel)) channels.get(curChannel)!.sample = text(data!);
        break;
      case EV.patternNew:
        curPattern = patternById(val);
        break;
      case EV.patternName:
        if (curPattern) curPattern.name = text(data!);
        break;
      case EV.notes: {
        if (!curPattern || !data) break;
        const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
        for (let o = 0; o + 24 <= data.length; o += 24) {
          const n: ImportedNote = {
            tick: dv.getUint32(o, true),
            dur: Math.max(1, dv.getUint32(o + 8, true)),
            pitch: Math.min(127, dv.getUint16(o + 12, true) & 0x7f),
            vel: Math.max(1, Math.min(127, Math.round((data[o + 21]! / 128) * 127))),
          };
          curPattern.notes.push({ ch: dv.getUint16(o + 6, true), n });
        }
        break;
      }
      default:
        break;
    }
  }

  const bpm = tempo > 0 ? tempo : coarse > 0 ? coarse + fine / 1000 : 140;
  // patterny jeden po drugim (układ playlisty FL nie jest przenoszony)
  const bar = ppq * 4;
  const byChannel = new Map<number, ImportedNote[]>();
  let offset = 0;
  for (const p of patterns.sort((a, b) => a.id - b.id)) {
    if (!p.notes.length) continue;
    const end = Math.max(...p.notes.map((x) => x.n.tick + x.n.dur));
    for (const { ch, n } of p.notes) {
      const list = byChannel.get(ch) ?? [];
      list.push({ ...n, tick: n.tick + offset });
      byChannel.set(ch, list);
    }
    offset += Math.max(bar, Math.ceil(end / bar) * bar);
  }
  const tracks: ImportedTrack[] = [];
  for (const [ch, notes] of [...byChannel].sort((a, b) => a[0] - b[0])) {
    const info = channels.get(ch);
    const label = info?.name || info?.sample.split(/[\\/]/).pop()?.replace(/\.[a-z0-9]+$/i, '') || info?.plugin || `Kanał ${ch + 1}`;
    const drum = looksLikeDrum(`${info?.name ?? ''} ${info?.sample ?? ''}`);
    tracks.push({ name: label.slice(0, 40), drum, notes: notes.sort((a, b) => a.tick - b.tick) });
  }
  return { name: title || name, bpm: Math.round(bpm * 10) / 10, ppq, tracks };
}

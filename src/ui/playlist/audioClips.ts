import { getEngine } from '../../engine/engine';
import { getGenerator } from '../../instruments/registry';
import { MAX_IMPORT_BYTES, saveSample } from '../../library/sampleStore';
import { pl } from '../../locale/pl';
import { addChannel } from '../../project/commands';
import { newId } from '../../project/ids';
import { useProject } from '../../project/store';
import type { Channel, SampleSource } from '../../project/types';

// Klipy audio na playliście: jeden dźwięk w wybranym miejscu utworu (producer tag, wejście, efekt przejścia).

/** Pędzel playlisty: id patternu albo „ch:<id kanału>” dla pojedynczego dźwięku. */
export const SOUND_BRUSH = 'ch:';
export const soundBrush = (channelId: string) => `${SOUND_BRUSH}${channelId}`;
export const brushChannel = (brush: string) => (brush.startsWith(SOUND_BRUSH) ? brush.slice(SOUND_BRUSH.length) : null);

/** Bufor dźwięku kanału (do długości klipu i rysowania fali); null, gdy jeszcze się wczytuje. */
export function soundBuffer(ch: Channel): AudioBuffer | null {
  const engine = getEngine();
  if (!engine) return null;
  const gen = getGenerator(ch.kind);
  if (gen.engine === 'sampler') return ch.sample ? engine.samples.get(ch.sample.source) : null;
  if (gen.engine === 'buffer') return engine.cache.get(ch, ch.note);
  return null;
}

/** Długość klipu w krokach, tak żeby zmieścił się cały dźwięk (syntezator: 1 takt). */
export function soundSteps(ch: Channel, bpm: number): number {
  const buf = soundBuffer(ch);
  if (!buf) return getGenerator(ch.kind).engine === 'synth' ? 16 : 4;
  return Math.max(1, Math.ceil((buf.duration * bpm) / 15));
}

export type ImportResult = { ok: true; channelId: string; name: string } | { ok: false; message: string };

/** Wczytuje plik jako jeden cały dźwięk (bez cięcia na kawałki) i dodaje go do projektu. */
export async function importSoundFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) return { ok: false, message: pl.importAudio.tooBig };
  const engine = getEngine();
  if (!engine) return { ok: false, message: pl.importAudio.failed };
  try {
    const bytes = await file.arrayBuffer();
    const decoded = await engine.ctx.decodeAudioData(bytes.slice(0));
    if (decoded.duration > 600) return { ok: false, message: pl.importAudio.tooLong };
    const id = newId('smp');
    await saveSample({ id, name: file.name, bytes, added: Date.now() });
    const source: SampleSource = { type: 'import', id, name: file.name };
    engine.samples.put(source, decoded);
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || pl.playlist.soundDefaultName;
    const channelId = newId('ch');
    useProject.getState().dispatch(addChannel({ name, kind: 'sampler', sample: { source, slices: [{ start: 0, pitch: 0, reverse: false }] }, note: 48 }, channelId));
    return { ok: true, channelId, name };
  } catch {
    return { ok: false, message: pl.importAudio.failed };
  }
}

const peaksCache = new WeakMap<AudioBuffer, Float32Array>();
/** Szczyty fali w 512 kubełkach (do rysowania w klipie). */
export function wavePeaks(buf: AudioBuffer): Float32Array {
  let p = peaksCache.get(buf);
  if (p) return p;
  const n = 512;
  p = new Float32Array(n);
  const data = buf.getChannelData(0);
  const per = Math.max(1, Math.floor(data.length / n));
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = i * per; j < Math.min(data.length, (i + 1) * per); j++) m = Math.max(m, Math.abs(data[j]!));
    p[i] = m;
  }
  let max = 0;
  for (const v of p) max = Math.max(max, v);
  if (max > 0) for (let i = 0; i < n; i++) p[i]! /= max;
  peaksCache.set(buf, p);
  return p;
}

/** Diagnostyka (testy automatyczne bez okna wyboru pliku). */
(globalThis as unknown as { __sbAddSound?: unknown }).__sbAddSound = (bytes: ArrayBuffer, name: string) => importSoundFile(new File([bytes], name));

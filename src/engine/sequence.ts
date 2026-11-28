import { CHROMATIC_ROOT, SLICE_ROOT } from '../instruments/generators/sampler';
import { getGenerator } from '../instruments/registry';
import { TICKS_PER_STEP, type AutoLane, type AutoPoint, type Channel, type Clip, type Note, type Pattern, type ProjectDoc } from '../project/types';

// Czysta logika: co gra na danym kroku (pattern albo cały utwór) i jakie są wartości automatyzacji.
// Używana przez odtwarzanie na żywo i przez eksport, więc oba brzmią tak samo.

export type PlayMode = 'pattern' | 'song';

export interface SeqEvent {
  channel: Channel;
  pitch: number;
  /** Przesunięcie od początku kroku w tickach (0…11). */
  offsetTicks: number;
  /** Długość nuty w tickach; null = uderzenie z step sequencera (dźwięk wybrzmiewa sam). */
  lengthTicks: number | null;
  velocity: number;
  slide: boolean;
  /** Klipy audio połączone jeden za drugim: dźwięk gra bez przerwy i zapętla się co tyle ticków. */
  loopTicks?: number;
}

/** Domyślna wysokość nuty dla kroku w step sequencerze. */
export function stepPitch(ch: Channel): number {
  const gen = getGenerator(ch.kind);
  if (gen.engine === 'sampler') return ch.sample && ch.sample.slices.length > 1 ? SLICE_ROOT : CHROMATIC_ROOT;
  if (gen.engine === 'synth') return 60;
  return gen.tonal ? ch.note : 60;
}

/** Długość utworu w krokach: koniec ostatniego klipu, zaokrąglony w górę do taktu (min. 1 takt). */
export function songLength(doc: ProjectDoc): number {
  const end = doc.arrangement.clips.reduce((m, c) => Math.max(m, c.start + c.length), 0);
  return Math.max(16, Math.ceil(end / 16) * 16);
}

export function activePattern(doc: ProjectDoc): Pattern {
  return doc.patterns.find((p) => p.id === doc.activePatternId) ?? doc.patterns[0]!;
}

/** Długość pętli odtwarzania w krokach. */
export function loopLength(doc: ProjectDoc, mode: PlayMode): number {
  return mode === 'song' ? songLength(doc) : activePattern(doc).length;
}

/** Które patterny i na którym swoim kroku grają w pozycji `position`. */
export function slicesAt(doc: ProjectDoc, mode: PlayMode, position: number): { pattern: Pattern; step: number }[] {
  if (mode === 'pattern') {
    const p = activePattern(doc);
    return [{ pattern: p, step: position % p.length }];
  }
  const out: { pattern: Pattern; step: number }[] = [];
  for (const c of doc.arrangement.clips) {
    if (c.channelId) continue;
    if (position < c.start || position >= c.start + c.length) continue;
    const pattern = doc.patterns.find((p) => p.id === c.patternId);
    if (pattern) out.push({ pattern, step: (position - c.start) % pattern.length });
  }
  return out;
}

const noteIndexCache = new WeakMap<Note[], Map<number, Note[]>>();
function notesByStep(notes: Note[]): Map<number, Note[]> {
  let idx = noteIndexCache.get(notes);
  if (!idx) {
    idx = new Map();
    for (const n of notes) {
      const step = Math.floor(n.start / TICKS_PER_STEP);
      const list = idx.get(step);
      if (list) list.push(n);
      else idx.set(step, [n]);
    }
    noteIndexCache.set(notes, idx);
  }
  return idx;
}

/**
 * Klipy audio tego samego dźwięku stykające się ze sobą grają jako jeden ciągły dźwięk.
 * Zwraca długość całego łańcucha (w krokach) dla pierwszego klipu albo 0, gdy klip jest dalszym ciągiem poprzedniego.
 */
export function audioChain(clips: readonly Clip[], c: Clip): number {
  const same = clips.filter((x) => x.channelId === c.channelId && x.id !== c.id);
  if (same.some((x) => x.start < c.start && x.start + x.length === c.start)) return 0;
  let end = c.start + c.length;
  for (;;) {
    const next = same.find((x) => x.start === end);
    if (!next) break;
    end = next.start + next.length;
  }
  return end - c.start;
}

/** Wysokość, na której klip audio gra dźwięk w oryginale (cały plik, bez przestrajania). */
export function audioClipPitch(ch: Channel): number {
  if (getGenerator(ch.kind).engine === 'sampler') return ch.sample && ch.sample.slices.length > 1 ? SLICE_ROOT : CHROMATIC_ROOT;
  return stepPitch(ch);
}

/** Wszystkie uderzenia i nuty, które zaczynają się na kroku `position`. Wyciszone kanały są pomijane. */
export function eventsAt(doc: ProjectDoc, mode: PlayMode, position: number): SeqEvent[] {
  const anySolo = doc.channels.some((c) => c.solo);
  const events: SeqEvent[] = [];
  if (mode === 'song') {
    for (const c of doc.arrangement.clips) {
      if (!c.channelId || c.start !== position) continue;
      const ch = doc.channels.find((x) => x.id === c.channelId);
      if (!ch || (anySolo ? !ch.solo : ch.mute)) continue;
      const chain = audioChain(doc.arrangement.clips, c);
      if (!chain) continue; // dalszy ciąg klipu przed nim: gra już ten sam dźwięk
      events.push({
        channel: ch,
        pitch: audioClipPitch(ch),
        offsetTicks: 0,
        lengthTicks: chain * TICKS_PER_STEP,
        velocity: 1,
        slide: false,
        ...(chain > c.length ? { loopTicks: c.length * TICKS_PER_STEP } : {}),
      });
    }
  }
  for (const { pattern, step } of slicesAt(doc, mode, position)) {
    for (const ch of doc.channels) {
      if (anySolo ? !ch.solo : ch.mute) continue;
      const vel = pattern.steps[ch.id]?.[step] ?? 0;
      if (vel > 0) events.push({ channel: ch, pitch: stepPitch(ch), offsetTicks: 0, lengthTicks: null, velocity: vel / 100, slide: false });
      const notes = pattern.notes[ch.id];
      if (!notes || notes.length === 0) continue;
      const list = notesByStep(notes).get(step);
      if (!list) continue;
      for (const n of list) {
        events.push({
          channel: ch,
          pitch: n.pitch,
          offsetTicks: n.start % TICKS_PER_STEP,
          lengthTicks: n.length,
          velocity: n.velocity / 100,
          slide: !!n.slide,
        });
      }
    }
  }
  return events;
}

/** Wartość automatyzacji w kroku (liniowo między punktami); null, gdy linia nie ma punktów. */
export function laneValueAt(points: readonly AutoPoint[], step: number): number | null {
  if (points.length === 0) return null;
  const first = points[0]!;
  if (step <= first.step) return first.value;
  for (let i = 1; i < points.length; i++) {
    const b = points[i]!;
    if (step <= b.step) {
      const a = points[i - 1]!;
      const span = b.step - a.step;
      return span <= 0 ? b.value : a.value + ((b.value - a.value) * (step - a.step)) / span;
    }
  }
  return points[points.length - 1]!.value;
}

export function laneKey(lane: Pick<AutoLane, 'target'>): string {
  return lane.target.kind === 'master' ? `master:${lane.target.param}` : `${lane.target.channelId}:${lane.target.param}`;
}

/** Wartości wszystkich aktywnych linii automatyzacji w kroku utworu. */
export function automationAt(doc: ProjectDoc, step: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const lane of doc.arrangement.lanes) {
    const v = laneValueAt(lane.points, step);
    if (v !== null) out.set(laneKey(lane), v);
  }
  return out;
}

/** Przeliczenie wartości 0…1 na parametr dźwięku. */
export const autoToGain = (v: number) => v * v;
export const autoToPan = (v: number) => v * 2 - 1;
/** Filtr dolnoprzepustowy: 0 = 100 Hz (zamulony), 1 = 20 kHz (otwarty). */
export const autoToCutoff = (v: number) => 100 * 200 ** Math.min(1, Math.max(0, v));

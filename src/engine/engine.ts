import { CHROMATIC_ROOT, SLICE_ROOT } from '../instruments/generators/sampler';
import { getGenerator } from '../instruments/registry';
import { dbToGain } from '../instruments/dsp/util';
import { loadMixerWorklet, MixerGraph, type MeterMessage } from '../mixer/graph';
import { MASTER_METER, meterBus, updateMeter } from '../project/meters';
import { selectActivePattern, useMeter, usePlayhead, useProject, type ProjectState } from '../project/store';
import { TICKS_PER_STEP, type Channel, type Note, type ProjectDoc, type SampleSource } from '../project/types';
import { BufferCache } from './bufferCache';
import { Clock } from './clock';
import { SampleBank } from './sampleBank';
import { advance, startState, stepDuration, type SchedulerState } from './scheduler';
import { createSynthVoice, type SynthVoice } from './synthVoice';

export const ENGINE_SAMPLE_RATE = 44_100;
/** Jak daleko do przodu planujemy uderzenia (sekundy). */
const LOOKAHEAD = 0.15;
/** Odstęp startu od naciśnięcia Play. */
const START_DELAY = 0.06;
const MAX_SYNTH_VOICES = 48;
const GATE_FADE = 0.025;

/** Głos odtwarzający bufor (perkusja, 808, sampler). */
interface BufferVoice {
  type: 'buffer';
  src: AudioBufferSourceNode;
  gain: GainNode;
  start: number;
  end: number;
  velocity: number;
  /** Wysokość, w której wyrenderowano bufor (do glide). */
  basePitch: number;
  pitch: number;
  release: number;
}

interface SynthVoiceRef {
  type: 'synth';
  voice: SynthVoice;
  end: number;
}

type Voice = BufferVoice | SynthVoiceRef;

interface Strip {
  /** Wejście kanału w mikserze. */
  input: AudioNode;
  voices: Voice[];
  /** Ostatni głos instrumentu mono (808), do ucinania i glide. */
  lastMono: BufferVoice | null;
  /** Wysokość ostatniej nuty mono (glide po przerwie startuje z niej). */
  lastMonoPitch: number | null;
}

export interface EngineDiagnostics {
  scheduledEvents: number;
  lateEvents: number;
  ticks: number;
  maxTickGapMs: number;
  renders: number;
}

/** Nuty patternu pogrupowane po krokach (szybkie wyszukiwanie przy każdym kroku). */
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

/** Domyślna wysokość nuty dla kroku w step sequencerze. */
export function stepPitch(ch: Channel): number {
  const gen = getGenerator(ch.kind);
  if (gen.engine === 'sampler') return ch.sample && ch.sample.slices.length > 1 ? SLICE_ROOT : CHROMATIC_ROOT;
  if (gen.engine === 'synth') return 60;
  return gen.tonal ? ch.note : 60;
}

/**
 * Silnik dźwięku. Czyta stan z magazynu projektu i sam reaguje na zmiany:
 * Play/Stop, tempo, kroki, nuty, głośności, nowe dźwięki.
 */
export class AudioEngine {
  readonly ctx: AudioContext;
  private mixer: MixerGraph | null = null;
  /** Zapasowe wyjście, gdy mikser (AudioWorklet) nie zadziała. */
  private fallbackOut: GainNode | null = null;
  private readonly cache: BufferCache;
  readonly samples: SampleBank;
  private readonly strips = new Map<string, Strip>();
  private readonly clock: Clock;
  private sched: SchedulerState | null = null;
  private playheadQueue: { position: number; time: number }[] = [];
  private lastPlayed: { position: number; time: number } | null = null;
  private raf = 0;
  private lastTick = 0;
  private synthCount = 0;
  private liveVoices = new Map<number, { channelId: string; voice: Voice }>();
  private liveId = 0;
  private unsubscribe: (() => void) | null = null;
  readonly diag: EngineDiagnostics = { scheduledEvents: 0, lateEvents: 0, ticks: 0, maxTickGapMs: 0, renders: 0 };

  constructor() {
    this.ctx = new AudioContext({ sampleRate: ENGINE_SAMPLE_RATE, latencyHint: 'interactive' });
    this.cache = new BufferCache(this.ctx);
    this.samples = new SampleBank(this.ctx);
    this.clock = new Clock(() => this.tick());
  }

  async init(): Promise<void> {
    const store = useProject.getState();
    store.setEngineStatus({ state: 'starting', sampleRate: this.ctx.sampleRate });
    try {
      await loadMixerWorklet(this.ctx);
      this.mixer = new MixerGraph(this.ctx, (id, m) => this.onMeter(id, m));
    } catch (err) {
      // Bez miksera program nadal gra (bez efektów); zapisujemy problem w konsoli.
      console.warn('Mikser niedostępny', err);
      this.fallbackOut = this.ctx.createGain();
      this.fallbackOut.gain.value = 0.7;
      this.fallbackOut.connect(this.ctx.destination);
    }

    this.syncStrips(store.doc);
    this.unsubscribe = useProject.subscribe((s, prev) => this.onStoreChange(s, prev));
    this.ctx.onstatechange = () => this.reportStatus();
    this.reportStatus();
    if (store.playing) this.startTransport();
    setTimeout(() => this.prerender(useProject.getState().doc), 0);
  }

  dispose(): void {
    this.unsubscribe?.();
    this.clock.stop();
    cancelAnimationFrame(this.raf);
    void this.ctx.close();
  }

  private onMeter(id: string, m: MeterMessage): void {
    if (id === MASTER_METER) {
      // Master nigdy nie przesterowuje (limiter); „za głośno” = limiter ścisza o ponad 6 dB.
      const hot = m.gr > 6;
      updateMeter(id, { ...m, clipped: hot });
      useMeter.setState({ peakL: m.peakL, peakR: m.peakR, ...(hot ? { clipAt: performance.now() } : {}) });
      return;
    }
    updateMeter(id, m);
  }

  private reportStatus(): void {
    const state = this.ctx.state === 'running' ? 'running' : this.ctx.state === 'suspended' ? 'suspended' : 'off';
    const latency = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
    useProject.getState().setEngineStatus({ state, sampleRate: this.ctx.sampleRate, latencyMs: Math.round(latency * 1000) });
  }

  private onStoreChange(s: ProjectState, prev: ProjectState): void {
    if (s.doc !== prev.doc) {
      this.syncStrips(s.doc);
      if (s.doc.channels !== prev.doc.channels) this.prerender(s.doc);
    }
    if (s.playing !== prev.playing) {
      if (s.playing) this.startTransport();
      else this.stopTransport();
    }
  }

  private syncStrips(doc: ProjectDoc): void {
    this.mixer?.sync(doc);
    const ids = new Set(doc.channels.map((c) => c.id));
    for (const [id, strip] of this.strips) {
      if (!ids.has(id)) {
        this.killVoices(strip, this.ctx.currentTime);
        this.strips.delete(id);
      }
    }
    for (const ch of doc.channels) {
      if (this.strips.has(ch.id)) continue;
      const input = this.mixer?.channelInput(ch.id) ?? this.fallbackOut;
      if (!input) continue;
      this.strips.set(ch.id, { input, voices: [], lastMono: null, lastMonoPitch: null });
    }
  }

  private prerender(doc: ProjectDoc): void {
    for (const ch of doc.channels) {
      const gen = getGenerator(ch.kind);
      if (gen.engine === 'buffer') this.cache.get(ch, ch.note);
      else if (gen.engine === 'sampler' && ch.sample) void this.samples.ensure(ch.sample.source);
    }
    this.diag.renders = this.cache.size;
  }

  private startTransport(): void {
    void this.ctx.resume();
    const doc = useProject.getState().doc;
    this.mixer?.resetLufs();
    this.sched = startState(this.ctx.currentTime + START_DELAY, doc.bpm);
    this.playheadQueue = [];
    this.lastTick = performance.now();
    this.clock.start();
    this.tick();
    const loop = () => {
      this.updatePlayhead();
      this.raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(loop);
  }

  private stopTransport(): void {
    this.clock.stop();
    this.sched = null;
    cancelAnimationFrame(this.raf);
    this.playheadQueue = [];
    this.lastPlayed = null;
    usePlayhead.setState({ step: -1 });
    const t = this.ctx.currentTime;
    for (const strip of this.strips.values()) this.killVoices(strip, t);
    this.mixer?.resetDuck();
  }

  /** Wywoływane przez zegar co ~20 ms: planuje uderzenia i nuty na najbliższe 150 ms. */
  private tick(): void {
    if (!this.sched) return;
    const now = performance.now();
    this.diag.ticks++;
    this.diag.maxTickGapMs = Math.max(this.diag.maxTickGapMs, now - this.lastTick);
    this.lastTick = now;

    const state = useProject.getState();
    const doc = state.doc;
    const pattern = selectActivePattern(state);
    const res = advance(this.sched, this.ctx.currentTime + LOOKAHEAD, { bpm: doc.bpm, swing: doc.swing, length: pattern.length });
    this.sched = res.state;
    if (res.events.length === 0) return;

    const dur = stepDuration(doc.bpm);
    const anySolo = doc.channels.some((c) => c.solo);
    const kickIds = new Set(doc.channels.filter((c) => c.kind === 'kick').map((c) => c.id));
    for (const ev of res.events) {
      let time = ev.time;
      if (time < this.ctx.currentTime) {
        this.diag.lateEvents++;
        time = this.ctx.currentTime;
      }
      this.playheadQueue.push({ position: ev.position, time });
      for (const ch of doc.channels) {
        if (anySolo ? !ch.solo : ch.mute) continue;
        const vel = pattern.steps[ch.id]?.[ev.position] ?? 0;
        if (vel > 0) {
          const gen = getGenerator(ch.kind);
          const gate = gen.engine === 'buffer' ? null : dur;
          this.playNote(ch, stepPitch(ch), time, gate, vel / 100, false);
          if (kickIds.has(ch.id)) this.mixer?.duckAt(time, vel / 100, kickIds);
          this.diag.scheduledEvents++;
        }
        const notes = pattern.notes[ch.id];
        if (notes && notes.length) {
          const list = notesByStep(notes).get(ev.position);
          if (list) {
            for (const n of list) {
              const offset = ((n.start % TICKS_PER_STEP) / TICKS_PER_STEP) * dur;
              this.playNote(ch, n.pitch, time + offset, (n.length / TICKS_PER_STEP) * dur, n.velocity / 100, !!n.slide);
              if (kickIds.has(ch.id)) this.mixer?.duckAt(time + offset, n.velocity / 100, kickIds);
              this.diag.scheduledEvents++;
            }
          }
        }
      }
    }
    if (this.diag.lateEvents !== state.engine.lateEvents) state.setEngineStatus({ lateEvents: this.diag.lateEvents });
  }

  /**
   * Odtwarza nutę kanału.
   * @param gate długość nuty w sekundach; null = dźwięk wybrzmiewa sam (perkusja z kroków).
   */
  private playNote(ch: Channel, pitch: number, time: number, gate: number | null, velocity: number, slide: boolean, dest?: AudioNode): Voice | null {
    const strip = this.strips.get(ch.id);
    const target = dest ?? strip?.input;
    if (!target) return null;
    const gen = getGenerator(ch.kind);

    if (gen.engine === 'synth') {
      if (this.synthCount >= MAX_SYNTH_VOICES && strip) this.stealSynthVoice(strip, time);
      const voice = createSynthVoice(this.ctx, ch.params, pitch, velocity, time, target);
      this.synthCount++;
      const ref: SynthVoiceRef = { type: 'synth', voice, end: gate === null ? Infinity : time + gate };
      if (gate !== null) voice.release(time + gate);
      if (strip && !dest) strip.voices.push(ref);
      voice.onEnded = () => {
        this.synthCount--;
        if (strip) strip.voices = strip.voices.filter((v) => v !== ref);
      };
      return ref;
    }

    if (gen.engine === 'sampler') return this.playSample(ch, strip, target, pitch, time, gate, velocity, !!dest);

    // Bufor: perkusja, 808, FX.
    const tonal = gen.tonal;
    const glideTime = ch.params['glide'] ?? 0.09;
    let glideFrom: number | null = null;
    if (tonal && gen.mono && strip && !dest) {
      const prev = strip.lastMono;
      if (slide && prev && prev.end > time && prev.start < time) {
        this.glide(prev, pitch, time, glideTime, gate, velocity);
        strip.lastMonoPitch = pitch;
        return prev;
      }
      // Glide po przerwie: nowa nuta startuje z wysokości poprzedniej i podjeżdża do swojej.
      if (slide && strip.lastMonoPitch !== null && strip.lastMonoPitch !== pitch) glideFrom = strip.lastMonoPitch;
      this.killVoices(strip, time, true);
      strip.lastMonoPitch = pitch;
    }
    const buffer = this.cache.get(ch, tonal ? pitch : ch.note);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    if (!tonal && pitch !== 60) src.playbackRate.value = 2 ** ((pitch - 60) / 12);
    if (glideFrom !== null) {
      src.playbackRate.setValueAtTime(2 ** ((glideFrom - pitch) / 12), time);
      src.playbackRate.exponentialRampToValueAtTime(1, time + glideTime);
    }
    const g = this.ctx.createGain();
    g.gain.value = velocity;
    src.connect(g);
    g.connect(target);
    src.start(time);
    const voice: BufferVoice = {
      type: 'buffer',
      src,
      gain: g,
      start: time,
      end: time + buffer.duration / src.playbackRate.value,
      velocity,
      basePitch: tonal ? pitch : 60,
      pitch,
      release: GATE_FADE,
    };
    if (gate !== null && tonal) this.setGate(voice, time + gate, !gen.mono);
    if (strip && !dest) {
      strip.voices.push(voice);
      if (gen.mono && tonal) strip.lastMono = voice;
    }
    src.onended = () => {
      g.disconnect();
      if (strip) {
        strip.voices = strip.voices.filter((v) => v !== voice);
        if (strip.lastMono === voice) strip.lastMono = null;
      }
    };
    return voice;
  }

  private playSample(
    ch: Channel,
    strip: Strip | undefined,
    target: AudioNode,
    pitch: number,
    time: number,
    gate: number | null,
    velocity: number,
    preview: boolean,
  ): Voice | null {
    const sample = ch.sample;
    if (!sample) return null;
    const full = this.samples.get(sample.source);
    if (!full) return null;
    const slices = sample.slices;
    let startFrac = 0;
    let endFrac = 1;
    let semis = (ch.params['pitch'] ?? 0) + 0;
    let reverse = false;
    if (slices.length > 1) {
      const idx = pitch - SLICE_ROOT;
      const slice = slices[idx];
      if (!slice) return null;
      startFrac = slice.start;
      endFrac = slices[idx + 1]?.start ?? 1;
      semis += slice.pitch;
      reverse = slice.reverse;
    } else {
      semis += pitch - CHROMATIC_ROOT;
    }
    const buffer = reverse ? this.samples.getReversed(sample.source) : full;
    if (!buffer) return null;
    const rate = 2 ** (semis / 12);
    const offset = (reverse ? 1 - endFrac : startFrac) * buffer.duration;
    const sliceLen = (endFrac - startFrac) * buffer.duration;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    const attack = ch.params['attack'] ?? 0.003;
    const release = ch.params['release'] ?? 0.04;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(velocity, time + attack);
    let node: AudioNode = src;
    const tone = ch.params['tone'] ?? 20000;
    if (tone < 19000) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = tone;
      src.connect(lp);
      node = lp;
    }
    node.connect(g);
    g.connect(target);
    src.start(time, offset, sliceLen);
    const natural = sliceLen / rate;
    const voice: BufferVoice = {
      type: 'buffer',
      src,
      gain: g,
      start: time,
      end: time + natural,
      velocity,
      basePitch: pitch,
      pitch,
      release,
    };
    if (gate !== null && gate < natural) this.setGate(voice, time + gate);
    else {
      // krótkie wyciszenie końca kawałka, żeby nie trzaskało
      const fadeAt = Math.max(time + attack, time + natural - 0.008);
      g.gain.setValueAtTime(velocity, fadeAt);
      g.gain.linearRampToValueAtTime(0, time + natural);
    }
    if (strip && !preview) strip.voices.push(voice);
    src.onended = () => {
      g.disconnect();
      if (strip) strip.voices = strip.voices.filter((v) => v !== voice);
    };
    return voice;
  }

  /** Ustala koniec nuty: wyciszenie w czasie `release`. Można wywołać ponownie (np. przy glide). */
  private setGate(v: BufferVoice, at: number, stop = true): void {
    const t = Math.max(at, v.start + 0.003);
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.velocity, t);
    v.gain.gain.linearRampToValueAtTime(0, t + v.release);
    v.end = Math.min(v.end, t + v.release);
    // 808 nie dostaje stop(): glide może jeszcze przedłużyć ten sam głos (wyciszony dograje do końca bufora).
    if (!stop) return;
    try {
      v.src.stop(t + v.release + 0.01);
    } catch {
      // zatrzymany
    }
  }

  /** 808 glide: płynna zmiana wysokości grającego głosu zamiast nowego uderzenia. */
  private glide(v: BufferVoice, pitch: number, time: number, glideTime: number, gate: number | null, velocity: number): void {
    const p = v.src.playbackRate;
    const from = 2 ** ((v.pitch - v.basePitch) / 12);
    const to = 2 ** ((pitch - v.basePitch) / 12);
    p.cancelScheduledValues(time);
    p.setValueAtTime(from, time);
    p.exponentialRampToValueAtTime(to, time + glideTime);
    v.pitch = pitch;
    // przedłużenie: odwołaj wcześniejsze wyciszenie
    v.gain.gain.cancelScheduledValues(time);
    v.gain.gain.setValueAtTime(Math.max(v.velocity, velocity), time);
    v.velocity = Math.max(v.velocity, velocity);
    const buf = v.src.buffer;
    const remaining = buf ? (buf.duration - (time - v.start) * from) / to : 1;
    v.end = time + Math.max(0.05, remaining);
    if (gate !== null) this.setGate(v, time + gate, false);
  }

  private stealSynthVoice(strip: Strip, at: number): void {
    const oldest = strip.voices.find((v): v is SynthVoiceRef => v.type === 'synth');
    if (oldest) oldest.voice.kill(at);
  }

  /** Wycisza grające głosy kanału (12 ms, bez trzasku). */
  private killVoices(strip: Strip, at: number, monoOnly = false): void {
    for (const v of strip.voices) {
      if (v.end <= at) continue;
      if (v.type === 'synth') {
        if (!monoOnly) v.voice.kill(at);
        v.end = at;
        continue;
      }
      const t = Math.max(at, this.ctx.currentTime);
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setValueAtTime(v.gain.gain.value, t);
      v.gain.gain.linearRampToValueAtTime(0, t + 0.012);
      try {
        v.src.stop(t + 0.015);
      } catch {
        // zatrzymany
      }
      v.end = t;
    }
    if (strip.lastMono && strip.lastMono.end <= at) strip.lastMono = null;
  }

  private updatePlayhead(): void {
    const audible = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    let current: number | null = null;
    while (this.playheadQueue.length > 0 && this.playheadQueue[0]!.time <= audible) {
      const ev = this.playheadQueue.shift()!;
      current = ev.position;
      this.lastPlayed = ev;
    }
    if (current !== null && usePlayhead.getState().step !== current) usePlayhead.setState({ step: current });
  }

  /** Dokładna pozycja odtwarzania w tickach (z ułamkiem), do płynnej linii w piano rollu; −1 gdy stoi. */
  playheadTicks(): number {
    if (!this.sched || !this.lastPlayed) return -1;
    const doc = useProject.getState().doc;
    const audible = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    const frac = Math.min(1, Math.max(0, (audible - this.lastPlayed.time) / stepDuration(doc.bpm)));
    return (this.lastPlayed.position + frac) * TICKS_PER_STEP;
  }

  /** Odsłuch dźwięku (przeglądarka, edytor), z pominięciem ścieżki kanału. */
  preview(sound: Pick<Channel, 'kind' | 'params' | 'seed' | 'note' | 'volume'> & { sample?: Channel['sample'] }, pitch?: number): void {
    void this.ctx.resume();
    const fake: Channel = { id: '__preview__', name: '', pan: 0, mute: false, solo: false, color: 0, ...sound } as Channel;
    const out = this.mixer?.previewInput ?? this.fallbackOut;
    if (!out) return;
    const gain = this.ctx.createGain();
    gain.gain.value = dbToGain(sound.volume);
    gain.connect(out);
    const gen = getGenerator(fake.kind);
    const p = pitch ?? stepPitch(fake);
    const gate = gen.engine === 'synth' ? 0.6 : gen.engine === 'sampler' ? 4 : null;
    this.playNote(fake, p, this.ctx.currentTime + 0.005, gate, 1, false, gain);
    setTimeout(() => gain.disconnect(), 8000);
  }

  /** Gra na żywo (klawiatura komputera): zwraca identyfikator do noteOff. */
  noteOn(channelId: string, pitch: number, velocity = 1): number | null {
    void this.ctx.resume();
    const ch = useProject.getState().doc.channels.find((c) => c.id === channelId);
    if (!ch) return null;
    const voice = this.playNote(ch, pitch, this.ctx.currentTime + 0.003, null, velocity, false);
    if (!voice) return null;
    const id = ++this.liveId;
    this.liveVoices.set(id, { channelId, voice });
    return id;
  }

  noteOff(id: number): void {
    const live = this.liveVoices.get(id);
    if (!live) return;
    this.liveVoices.delete(id);
    const t = this.ctx.currentTime;
    const ch = useProject.getState().doc.channels.find((c) => c.id === live.channelId);
    if (live.voice.type === 'synth') live.voice.voice.release(t);
    else if (ch && getGenerator(ch.kind).engine !== 'buffer') this.setGate(live.voice, t);
    else if (ch && getGenerator(ch.kind).mono) this.setGate(live.voice, t, false);
  }

  /** Bufor próbki samplera (do rysowania fali i cięcia). */
  sampleBuffer(src: SampleSource): Promise<AudioBuffer | null> {
    return this.samples.ensure(src);
  }
}

let engine: AudioEngine | null = null;

/** Uruchamia silnik raz na cały program. */
export function startEngine(): AudioEngine | null {
  if (engine) return engine;
  try {
    engine = new AudioEngine();
    void engine.init();
    const w = window as unknown as { __sbDiag?: EngineDiagnostics; __sbMeters?: typeof meterBus };
    w.__sbDiag = engine.diag;
    w.__sbMeters = meterBus;
    return engine;
  } catch (err) {
    console.error('Nie udało się uruchomić dźwięku', err);
    useProject.getState().setEngineStatus({ state: 'error' });
    return null;
  }
}

export function getEngine(): AudioEngine | null {
  return engine;
}

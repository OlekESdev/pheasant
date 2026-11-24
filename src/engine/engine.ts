import { getGenerator } from '../instruments/registry';
import { dbToGain } from '../instruments/dsp/util';
import { selectActivePattern, useMeter, usePlayhead, useProject, type ProjectState } from '../project/store';
import type { Channel, ProjectDoc } from '../project/types';
import { BufferCache } from './bufferCache';
import { Clock } from './clock';
import { advance, startState, type SchedulerState } from './scheduler';
import limiterUrl from './worklets/master-limiter.worklet.ts?worker&url';

export const ENGINE_SAMPLE_RATE = 44_100;
/** Jak daleko do przodu planujemy uderzenia (sekundy). */
const LOOKAHEAD = 0.15;
/** Odstęp startu od naciśnięcia Play. */
const START_DELAY = 0.06;
const MASTER_GAIN = 0.8;

interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  end: number;
}

interface Strip {
  input: GainNode;
  pan: StereoPannerNode;
  voices: Voice[];
}

export interface EngineDiagnostics {
  scheduledEvents: number;
  lateEvents: number;
  ticks: number;
  maxTickGapMs: number;
  renders: number;
}

/**
 * Silnik dźwięku. Czyta stan z magazynu projektu i sam reaguje na zmiany:
 * Play/Stop, tempo, kroki, głośności, nowe dźwięki.
 */
export class AudioEngine {
  readonly ctx: AudioContext;
  private readonly master: GainNode;
  private limiter: AudioWorkletNode | null = null;
  private readonly cache: BufferCache;
  private readonly strips = new Map<string, Strip>();
  private readonly clock: Clock;
  private sched: SchedulerState | null = null;
  private playheadQueue: { position: number; time: number }[] = [];
  private raf = 0;
  private lastTick = 0;
  private unsubscribe: (() => void) | null = null;
  readonly diag: EngineDiagnostics = { scheduledEvents: 0, lateEvents: 0, ticks: 0, maxTickGapMs: 0, renders: 0 };

  constructor() {
    this.ctx = new AudioContext({ sampleRate: ENGINE_SAMPLE_RATE, latencyHint: 'interactive' });
    this.master = this.ctx.createGain();
    this.master.gain.value = MASTER_GAIN;
    this.master.connect(this.ctx.destination);
    this.cache = new BufferCache(this.ctx);
    this.clock = new Clock(() => this.tick());
  }

  async init(): Promise<void> {
    const store = useProject.getState();
    store.setEngineStatus({ state: 'starting', sampleRate: this.ctx.sampleRate });
    try {
      await this.ctx.audioWorklet.addModule(limiterUrl);
      const limiter = new AudioWorkletNode(this.ctx, 'sb-master-limiter', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      limiter.port.onmessage = (e: MessageEvent<{ peakL: number; peakR: number; clipped: boolean }>) => {
        useMeter.setState({ peakL: e.data.peakL, peakR: e.data.peakR, ...(e.data.clipped ? { clipAt: performance.now() } : {}) });
      };
      this.master.disconnect();
      this.master.connect(limiter);
      limiter.connect(this.ctx.destination);
      this.limiter = limiter;
    } catch (err) {
      // Bez limitera program nadal gra; zapisujemy problem w konsoli.
      console.warn('Limiter niedostępny', err);
    }

    this.syncStrips(store.doc);
    this.unsubscribe = useProject.subscribe((s, prev) => this.onStoreChange(s, prev));
    this.ctx.onstatechange = () => this.reportStatus();
    this.reportStatus();
    if (store.playing) this.startTransport();
    // Wstępne wyrenderowanie dźwięków w tle, żeby pierwsze Play było natychmiastowe.
    setTimeout(() => this.prerender(useProject.getState().doc), 0);
  }

  dispose(): void {
    this.unsubscribe?.();
    this.clock.stop();
    cancelAnimationFrame(this.raf);
    void this.ctx.close();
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

  /** Tworzy/usuwa ścieżki kanałów i ustawia ich głośność i panoramę. */
  private syncStrips(doc: ProjectDoc): void {
    const ids = new Set(doc.channels.map((c) => c.id));
    for (const [id, strip] of this.strips) {
      if (!ids.has(id)) {
        this.fadeOutVoices(strip, this.ctx.currentTime);
        setTimeout(() => {
          strip.input.disconnect();
          strip.pan.disconnect();
        }, 200);
        this.strips.delete(id);
      }
    }
    const t = this.ctx.currentTime;
    for (const ch of doc.channels) {
      let strip = this.strips.get(ch.id);
      if (!strip) {
        const input = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();
        input.connect(pan);
        pan.connect(this.master);
        strip = { input, pan, voices: [] };
        this.strips.set(ch.id, strip);
        input.gain.value = dbToGain(ch.volume);
        pan.pan.value = ch.pan;
      }
      strip.input.gain.setTargetAtTime(dbToGain(ch.volume), t, 0.015);
      strip.pan.pan.setTargetAtTime(ch.pan, t, 0.015);
    }
  }

  private prerender(doc: ProjectDoc): void {
    for (const ch of doc.channels) {
      this.cache.get(ch, ch.note);
      this.diag.renders = this.cache.size;
    }
  }

  private startTransport(): void {
    void this.ctx.resume();
    const doc = useProject.getState().doc;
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
    usePlayhead.setState({ step: -1 });
    const t = this.ctx.currentTime;
    for (const strip of this.strips.values()) this.fadeOutVoices(strip, t);
  }

  /** Wywoływane przez zegar co ~20 ms: planuje uderzenia na najbliższe 150 ms. */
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

    const anySolo = doc.channels.some((c) => c.solo);
    for (const ev of res.events) {
      let time = ev.time;
      if (time < this.ctx.currentTime) {
        this.diag.lateEvents++;
        time = this.ctx.currentTime;
      }
      this.playheadQueue.push({ position: ev.position, time });
      for (const ch of doc.channels) {
        const vel = pattern.steps[ch.id]?.[ev.position] ?? 0;
        if (vel <= 0) continue;
        if (anySolo ? !ch.solo : ch.mute) continue;
        this.playVoice(ch, time, vel / 100);
        this.diag.scheduledEvents++;
      }
    }
    if (this.diag.lateEvents !== state.engine.lateEvents) state.setEngineStatus({ lateEvents: this.diag.lateEvents });
  }

  private playVoice(ch: Channel, time: number, velocity: number, destination?: AudioNode): void {
    const strip = this.strips.get(ch.id);
    const target = destination ?? strip?.input;
    if (!target) return;
    const buffer = this.cache.get(ch, ch.note);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = velocity;
    src.connect(gain);
    gain.connect(target);
    if (strip && getGenerator(ch.kind).mono) this.fadeOutVoices(strip, time);
    src.start(time);
    const voice: Voice = { src, gain, end: time + buffer.duration };
    if (strip && !destination) strip.voices.push(voice);
    src.onended = () => {
      gain.disconnect();
      if (strip) strip.voices = strip.voices.filter((v) => v !== voice);
    };
  }

  /** Szybko wycisza grające dźwięki kanału (dla 808 i przy Stop), bez trzasku. */
  private fadeOutVoices(strip: Strip, at: number): void {
    for (const v of strip.voices) {
      if (v.end <= at) continue;
      const t = Math.max(at, this.ctx.currentTime);
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setValueAtTime(v.gain.gain.value, t);
      v.gain.gain.linearRampToValueAtTime(0, t + 0.012);
      try {
        v.src.stop(t + 0.015);
      } catch {
        // już zatrzymany
      }
      v.end = t;
    }
  }

  private updatePlayhead(): void {
    const audible = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    let current: number | null = null;
    while (this.playheadQueue.length > 0 && this.playheadQueue[0]!.time <= audible) {
      current = this.playheadQueue.shift()!.position;
    }
    if (current !== null && usePlayhead.getState().step !== current) usePlayhead.setState({ step: current });
  }

  /** Odsłuch dźwięku (przeglądarka, edytor), z pominięciem ścieżki kanału. */
  preview(sound: Pick<Channel, 'kind' | 'params' | 'seed' | 'note' | 'volume'>): void {
    void this.ctx.resume();
    const fake: Channel = { id: '__preview__', name: '', pan: 0, mute: false, solo: false, color: 0, ...sound };
    const gain = this.ctx.createGain();
    gain.gain.value = dbToGain(sound.volume);
    gain.connect(this.master);
    this.playVoice(fake, this.ctx.currentTime + 0.005, 1, gain);
    setTimeout(() => gain.disconnect(), 5000);
  }
}

let engine: AudioEngine | null = null;

/** Uruchamia silnik raz na cały program. */
export function startEngine(): AudioEngine | null {
  if (engine) return engine;
  try {
    engine = new AudioEngine();
    void engine.init();
    (window as unknown as { __sbDiag?: EngineDiagnostics }).__sbDiag = engine.diag;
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

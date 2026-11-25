import { loadMixerWorklet, MixerGraph, type MeterMessage } from '../mixer/graph';
import { MASTER_METER, meterBus, updateMeter } from '../project/meters';
import { useMeter, usePlayhead, useProject, type ProjectState } from '../project/store';
import { TICKS_PER_STEP, type Channel, type ProjectDoc, type SampleSource } from '../project/types';
import { getGenerator } from '../instruments/registry';
import { dbToGain } from '../instruments/dsp/util';
import { BufferCache } from './bufferCache';
import { Clock } from './clock';
import { SampleBank } from './sampleBank';
import { advance, startState, stepDuration, type SchedulerState } from './scheduler';
import { automationAt, loopLength, slicesAt, stepPitch, type PlayMode } from './sequence';
import { VoicePlayer, type Voice } from './voices';
import { scheduleStep } from './playStep';

export { stepPitch } from './sequence';

export const ENGINE_SAMPLE_RATE = 44_100;
/** Jak daleko do przodu planujemy uderzenia (sekundy). */
const LOOKAHEAD = 0.15;
/** Odstęp startu od naciśnięcia Play. */
const START_DELAY = 0.06;

export interface EngineDiagnostics {
  scheduledEvents: number;
  lateEvents: number;
  ticks: number;
  maxTickGapMs: number;
  renders: number;
}

/**
 * Silnik dźwięku na żywo. Czyta stan z magazynu projektu i sam reaguje na zmiany:
 * Play/Stop, tryb Pattern/Utwór, tempo, kroki, nuty, automatyzacja, mikser.
 */
export class AudioEngine {
  readonly ctx: AudioContext;
  private mixer: MixerGraph | null = null;
  /** Zapasowe wyjście, gdy mikser (AudioWorklet) nie zadziała. */
  private fallbackOut: GainNode | null = null;
  readonly cache: BufferCache;
  readonly samples: SampleBank;
  private readonly voices: VoicePlayer;
  private readonly clock: Clock;
  private sched: SchedulerState | null = null;
  /** Czas (zegar audio), w którym zabrzmiał pierwszy krok bieżącego odtwarzania; null gdy stoi. */
  transportStartTime: number | null = null;
  private mode: PlayMode = 'pattern';
  private playheadQueue: { position: number; time: number }[] = [];
  private lastPlayed: { position: number; time: number } | null = null;
  private autoStarted = false;
  private raf = 0;
  private lastTick = 0;
  private liveVoices = new Map<number, { channelId: string; voice: Voice }>();
  private liveId = 0;
  private unsubscribe: (() => void) | null = null;
  readonly diag: EngineDiagnostics = { scheduledEvents: 0, lateEvents: 0, ticks: 0, maxTickGapMs: 0, renders: 0 };

  constructor() {
    this.ctx = new AudioContext({ sampleRate: ENGINE_SAMPLE_RATE, latencyHint: 'interactive' });
    this.cache = new BufferCache(this.ctx);
    this.samples = new SampleBank(this.ctx);
    this.voices = new VoicePlayer(this.ctx, this.cache, this.samples);
    this.clock = new Clock(() => this.tick());
  }

  async init(): Promise<void> {
    const store = useProject.getState();
    store.setEngineStatus({ state: 'starting', sampleRate: this.ctx.sampleRate });
    try {
      await loadMixerWorklet(this.ctx);
      this.mixer = new MixerGraph(this.ctx, (id, m) => this.onMeter(id, m));
    } catch (err) {
      console.warn('Mikser niedostępny', err);
      this.fallbackOut = this.ctx.createGain();
      this.fallbackOut.gain.value = 0.7;
      this.fallbackOut.connect(this.ctx.destination);
    }
    this.syncChannels(store.doc);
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
      this.syncChannels(s.doc);
      if (s.doc.channels !== prev.doc.channels) this.prerender(s.doc);
    }
    if (s.playing !== prev.playing) {
      if (s.playing) this.startTransport();
      else this.stopTransport();
    } else if (s.playing && s.playMode !== prev.playMode) {
      // zmiana trybu w trakcie gry: start od początku
      this.stopTransport();
      this.startTransport();
    }
  }

  private syncChannels(doc: ProjectDoc): void {
    this.mixer?.sync(doc);
    this.voices.syncChannels(
      doc.channels.map((c) => c.id),
      (id) => this.mixer?.channelInput(id) ?? this.fallbackOut,
    );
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
    const s = useProject.getState();
    this.mode = s.playMode;
    this.mixer?.resetLufs();
    this.mixer?.resetAutomation();
    this.autoStarted = false;
    this.sched = startState(this.ctx.currentTime + START_DELAY, s.doc.bpm);
    this.transportStartTime = this.ctx.currentTime + START_DELAY;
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
    this.transportStartTime = null;
    cancelAnimationFrame(this.raf);
    this.playheadQueue = [];
    this.lastPlayed = null;
    usePlayhead.setState({ step: -1, songStep: -1 });
    this.voices.killAll(this.ctx.currentTime);
    this.mixer?.resetDuck();
    this.mixer?.resetAutomation();
  }

  /** Wywoływane przez zegar co ~20 ms: planuje uderzenia, nuty i automatykę na najbliższe 150 ms. */
  private tick(): void {
    if (!this.sched) return;
    const now = performance.now();
    this.diag.ticks++;
    this.diag.maxTickGapMs = Math.max(this.diag.maxTickGapMs, now - this.lastTick);
    this.lastTick = now;

    const state = useProject.getState();
    const doc = state.doc;
    const res = advance(this.sched, this.ctx.currentTime + LOOKAHEAD, { bpm: doc.bpm, swing: doc.swing, length: loopLength(doc, this.mode) });
    this.sched = res.state;
    if (res.events.length === 0) return;

    for (const ev of res.events) {
      let time = ev.time;
      if (time < this.ctx.currentTime) {
        this.diag.lateEvents++;
        time = this.ctx.currentTime;
      }
      this.playheadQueue.push({ position: ev.position, time });
      this.diag.scheduledEvents += scheduleStep(doc, this.mode, ev.position, time, this.voices, this.mixer);
      if (this.mode === 'song' && this.mixer) {
        for (const [key, value] of automationAt(doc, ev.position)) this.mixer.automate(key, value, time, !this.autoStarted || ev.position === 0);
        this.autoStarted = true;
      }
    }
    if (this.diag.lateEvents !== state.engine.lateEvents) state.setEngineStatus({ lateEvents: this.diag.lateEvents });
  }

  private updatePlayhead(): void {
    const audible = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    let current: number | null = null;
    while (this.playheadQueue.length > 0 && this.playheadQueue[0]!.time <= audible) {
      const ev = this.playheadQueue.shift()!;
      current = ev.position;
      this.lastPlayed = ev;
    }
    if (current === null) return;
    const doc = useProject.getState().doc;
    let step = current;
    let songStep = -1;
    if (this.mode === 'song') {
      songStep = current;
      step = slicesAt(doc, 'song', current).find((x) => x.pattern.id === doc.activePatternId)?.step ?? -1;
    }
    const ph = usePlayhead.getState();
    if (ph.step !== step || ph.songStep !== songStep) usePlayhead.setState({ step, songStep });
  }

  /** Pozycja odtwarzania (z ułamkiem) w tickach edytowanego patternu; −1 gdy stoi albo pattern nie gra. */
  playheadTicks(): number {
    if (!this.sched || !this.lastPlayed) return -1;
    const step = usePlayhead.getState().step;
    if (step < 0) return -1;
    return (step + this.playheadFraction()) * TICKS_PER_STEP;
  }

  /** Pozycja w krokach utworu (z ułamkiem), dla playlisty; −1 gdy nie gra utwór. */
  songPosition(): number {
    if (!this.sched || !this.lastPlayed || this.mode !== 'song') return -1;
    return this.lastPlayed.position + this.playheadFraction();
  }

  private playheadFraction(): number {
    if (!this.lastPlayed) return 0;
    const audible = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    return Math.min(1, Math.max(0, (audible - this.lastPlayed.time) / stepDuration(useProject.getState().doc.bpm)));
  }

  /** Odsłuch dźwięku (przeglądarka, edytor), z pominięciem kanału. */
  preview(sound: Pick<Channel, 'kind' | 'params' | 'seed' | 'note' | 'volume'> & { sample?: Channel['sample'] }, pitch?: number): void {
    void this.ctx.resume();
    const out = this.mixer?.previewInput ?? this.fallbackOut;
    if (!out) return;
    const fake = { id: '__preview__', name: '', pan: 0, mute: false, solo: false, color: 0, group: 'fx', mix: {}, ...sound } as Channel;
    const gain = this.ctx.createGain();
    gain.gain.value = dbToGain(sound.volume);
    gain.connect(out);
    const gen = getGenerator(fake.kind);
    const p = pitch ?? stepPitch(fake);
    const gate = gen.engine === 'synth' ? 0.6 : gen.engine === 'sampler' ? 4 : null;
    this.voices.playNote(fake, p, this.ctx.currentTime + 0.005, gate, 1, false, gain);
    setTimeout(() => gain.disconnect(), 8000);
  }

  /** Gra na żywo (klawiatura komputera): zwraca identyfikator do noteOff. */
  noteOn(channelId: string, pitch: number, velocity = 1): number | null {
    void this.ctx.resume();
    const ch = useProject.getState().doc.channels.find((c) => c.id === channelId);
    if (!ch) return null;
    const voice = this.voices.playNote(ch, pitch, this.ctx.currentTime + 0.003, null, velocity, false);
    if (!voice) return null;
    const id = ++this.liveId;
    this.liveVoices.set(id, { channelId, voice });
    return id;
  }

  noteOff(id: number): void {
    const live = this.liveVoices.get(id);
    if (!live) return;
    this.liveVoices.delete(id);
    const ch = useProject.getState().doc.channels.find((c) => c.id === live.channelId);
    if (ch) this.voices.release(ch, live.voice, this.ctx.currentTime);
  }

  /** Wejście dla wokalu z Voice Studio (przez master z limiterem, jak cały bit). */
  voiceOutput(): AudioNode | null {
    return this.mixer?.previewInput ?? this.fallbackOut;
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

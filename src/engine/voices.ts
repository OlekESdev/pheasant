import { CHROMATIC_ROOT, SLICE_ROOT } from '../instruments/generators/sampler';
import { getGenerator } from '../instruments/registry';
import type { Channel } from '../project/types';
import type { BufferCache } from './bufferCache';
import type { SampleBank } from './sampleBank';
import { createSynthVoice, type SynthVoice } from './synthVoice';

const MAX_SYNTH_VOICES = 48;
const GATE_FADE = 0.025;

/** Głos odtwarzający bufor (perkusja, 808, sampler). */
export interface BufferVoice {
  type: 'buffer';
  src: AudioBufferSourceNode;
  gain: GainNode;
  start: number;
  end: number;
  velocity: number;
  basePitch: number;
  pitch: number;
  release: number;
}

export interface SynthVoiceRef {
  type: 'synth';
  voice: SynthVoice;
  end: number;
}

export type Voice = BufferVoice | SynthVoiceRef;

interface Strip {
  input: AudioNode;
  voices: Voice[];
  lastMono: BufferVoice | null;
  lastMonoPitch: number | null;
}

/**
 * Odtwarzacz nut dla jednego kontekstu audio (na żywo albo offline przy eksporcie).
 * Ten sam kod gra w programie i w eksporcie, dlatego plik brzmi tak samo jak odsłuch.
 */
export class VoicePlayer {
  private readonly strips = new Map<string, Strip>();
  private synthCount = 0;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly cache: BufferCache,
    private readonly samples: SampleBank,
  ) {}

  /** Podpina kanał do wejścia (w mikserze). Usuwa kanały, których już nie ma. */
  syncChannels(ids: readonly string[], inputFor: (id: string) => AudioNode | null): void {
    const keep = new Set(ids);
    for (const [id, strip] of this.strips) {
      if (!keep.has(id)) {
        this.killVoices(strip, this.ctx.currentTime);
        this.strips.delete(id);
      }
    }
    for (const id of ids) {
      if (this.strips.has(id)) continue;
      const input = inputFor(id);
      if (input) this.strips.set(id, { input, voices: [], lastMono: null, lastMonoPitch: null });
    }
  }

  killAll(at = this.ctx.currentTime): void {
    for (const s of this.strips.values()) this.killVoices(s, at);
  }

  /**
   * Odtwarza nutę kanału.
   * @param gate długość w sekundach; null = dźwięk wybrzmiewa sam (perkusja z kroków).
   * @param dest inne wyjście (odsłuch), z pominięciem kanału.
   */
  playNote(ch: Channel, pitch: number, time: number, gate: number | null, velocity: number, slide: boolean, dest?: AudioNode, loopSec?: number): Voice | null {
    const strip = dest ? undefined : this.strips.get(ch.id);
    const target = dest ?? strip?.input;
    if (!target) return null;
    const gen = getGenerator(ch.kind);

    if (gen.engine === 'synth') {
      if (this.synthCount >= MAX_SYNTH_VOICES && strip) this.stealSynthVoice(strip, time);
      const voice = createSynthVoice(this.ctx, ch.params, pitch, velocity, time, target);
      this.synthCount++;
      const ref: SynthVoiceRef = { type: 'synth', voice, end: gate === null ? Infinity : time + gate };
      if (gate !== null) voice.release(time + gate);
      if (strip) strip.voices.push(ref);
      voice.onEnded = () => {
        this.synthCount--;
        if (strip) strip.voices = strip.voices.filter((v) => v !== ref);
      };
      return ref;
    }

    if (gen.engine === 'sampler') return this.playSample(ch, strip, target, pitch, time, gate, velocity, loopSec);

    const tonal = gen.tonal;
    const glideTime = ch.params['glide'] ?? 0.09;
    let glideFrom: number | null = null;
    if (tonal && gen.mono && strip) {
      const prev = strip.lastMono;
      if (slide && prev && prev.end > time && prev.start < time) {
        this.glide(prev, pitch, time, glideTime, gate, velocity);
        strip.lastMonoPitch = pitch;
        return prev;
      }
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
    if (strip) {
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

  private playSample(ch: Channel, strip: Strip | undefined, target: AudioNode, pitch: number, time: number, gate: number | null, velocity: number, loopSec?: number): Voice | null {
    const sample = ch.sample;
    if (!sample) return null;
    const full = this.samples.get(sample.source);
    if (!full) return null;
    const slices = sample.slices;
    let startFrac = 0;
    let endFrac = 1;
    let semis = ch.params['pitch'] ?? 0;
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
    // Połączone klipy: ten sam dźwięk zapętla się bez ponownego startu (bez przerwy i kliknięcia na łączeniu).
    const looping = loopSec !== undefined && gate !== null && !reverse;
    if (looping) {
      src.loop = true;
      src.loopStart = offset;
      src.loopEnd = offset + Math.min(sliceLen, loopSec * rate);
      src.start(time, offset);
    } else src.start(time, offset, sliceLen);
    const natural = looping ? gate + 1 : sliceLen / rate;
    const voice: BufferVoice = { type: 'buffer', src, gain: g, start: time, end: time + natural, velocity, basePitch: pitch, pitch, release };
    if (gate !== null && gate < natural) this.setGate(voice, time + gate);
    else {
      const fadeAt = Math.max(time + attack, time + natural - 0.008);
      g.gain.setValueAtTime(velocity, fadeAt);
      g.gain.linearRampToValueAtTime(0, time + natural);
    }
    if (strip) strip.voices.push(voice);
    src.onended = () => {
      g.disconnect();
      if (strip) strip.voices = strip.voices.filter((v) => v !== voice);
    };
    return voice;
  }

  /** Koniec nuty: wyciszenie w czasie `release`. 808 nie dostaje stop(), bo glide może przedłużyć ten sam głos. */
  setGate(v: BufferVoice, at: number, stop = true): void {
    const t = Math.max(at, v.start + 0.003);
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.velocity, t);
    v.gain.gain.linearRampToValueAtTime(0, t + v.release);
    v.end = Math.min(v.end, t + v.release);
    if (!stop) return;
    try {
      v.src.stop(t + v.release + 0.01);
    } catch {
      // zatrzymany
    }
  }

  private glide(v: BufferVoice, pitch: number, time: number, glideTime: number, gate: number | null, velocity: number): void {
    const p = v.src.playbackRate;
    const from = 2 ** ((v.pitch - v.basePitch) / 12);
    const to = 2 ** ((pitch - v.basePitch) / 12);
    p.cancelScheduledValues(time);
    p.setValueAtTime(from, time);
    p.exponentialRampToValueAtTime(to, time + glideTime);
    v.pitch = pitch;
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

  /** Puszczenie klawisza (gra na żywo). */
  release(ch: Channel, v: Voice, at: number): void {
    if (v.type === 'synth') v.voice.release(at);
    else if (getGenerator(ch.kind).engine !== 'buffer') this.setGate(v, at);
    else if (getGenerator(ch.kind).mono) this.setGate(v, at, false);
  }
}

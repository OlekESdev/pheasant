import { WAVES } from '../instruments/generators/synth';
import { midiToFreq } from '../instruments/dsp/util';
import type { Params } from '../instruments/types';

/** Jeden głos syntezatora: 2 oscylatory → filtr (lub formanty) → obwiednia głośności. */
export interface SynthVoice {
  output: GainNode;
  startTime: number;
  /** Zwolnienie klawisza: wybrzmienie przez `release`. */
  release(at: number): void;
  /** Natychmiastowe (12 ms) wyciszenie. */
  kill(at: number): void;
  ended: boolean;
  /** Wywoływane, gdy głos całkiem ucichł i zwolnił węzły. */
  onEnded: (() => void) | null;
}

const wave = (v: number | undefined): OscillatorType => WAVES[Math.max(0, Math.min(3, Math.round(v ?? 2)))]!;

export function createSynthVoice(ctx: BaseAudioContext, p: Params, pitch: number, velocity: number, time: number, dest: AudioNode): SynthVoice {
  const f = midiToFreq(pitch);
  const detune = p['detune'] ?? 8;
  const mix = p['mix'] ?? 0.5;
  const level = (p['level'] ?? 0.5) * velocity;
  const attack = Math.max(0.002, p['attack'] ?? 0.01);
  const decay = Math.max(0.01, p['decay'] ?? 0.5);
  const sustain = Math.max(0, Math.min(1, p['sustain'] ?? 0.6));
  const releaseTime = Math.max(0.01, p['release'] ?? 0.3);
  const cutoff = p['cutoff'] ?? 2800;
  const envAmt = p['envAmt'] ?? 0.3;

  const o1 = ctx.createOscillator();
  o1.type = wave(p['wave1']);
  o1.frequency.value = f;
  o1.detune.value = -detune / 2;
  const o2 = ctx.createOscillator();
  o2.type = wave(p['wave2']);
  o2.frequency.value = f * 2 ** ((p['semi2'] ?? 0) / 12);
  o2.detune.value = detune / 2;
  const g1 = ctx.createGain();
  g1.gain.value = 1 - mix;
  const g2 = ctx.createGain();
  g2.gain.value = mix;
  o1.connect(g1);
  o2.connect(g2);

  const nodes: AudioScheduledSourceNode[] = [o1, o2];
  const vib = p['vibrato'] ?? 0;
  if (vib > 0.01) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.3;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, time);
    depth.gain.linearRampToValueAtTime(vib * 22, time + 0.35);
    lfo.connect(depth);
    depth.connect(o1.detune);
    depth.connect(o2.detune);
    nodes.push(lfo);
  }

  const amp = ctx.createGain();
  amp.gain.value = 0;
  let filterIn: AudioNode;
  if ((p['formant'] ?? 0) >= 0.5) {
    // Formanty samogłoski „aa”: chórowy charakter.
    const sum = ctx.createGain();
    const out = ctx.createBiquadFilter();
    out.type = 'lowpass';
    out.frequency.value = Math.min(16000, cutoff);
    for (const [freq, q, g] of [[730, 6, 1], [1090, 8, 0.55], [2440, 10, 0.35]] as const) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = q;
      const gg = ctx.createGain();
      gg.gain.value = g * 2.2;
      sum.connect(bp);
      bp.connect(gg);
      gg.connect(out);
    }
    out.connect(amp);
    filterIn = sum;
  } else {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.7 + (p['reso'] ?? 0) * 14;
    const peakF = Math.min(18000, cutoff * (1 + envAmt * 6));
    lp.frequency.setValueAtTime(peakF, time);
    lp.frequency.setTargetAtTime(cutoff, time + attack * 0.5, decay / 3);
    lp.connect(amp);
    filterIn = lp;
  }
  g1.connect(filterIn);
  g2.connect(filterIn);
  amp.connect(dest);

  amp.gain.setValueAtTime(0, time);
  amp.gain.linearRampToValueAtTime(level, time + attack);
  amp.gain.setTargetAtTime(level * sustain, time + attack, decay / 3);

  for (const n of nodes) n.start(time);

  const voice: SynthVoice = {
    output: amp,
    startTime: time,
    ended: false,
    onEnded: null,
    release(at: number) {
      const t = Math.max(at, time + 0.003);
      amp.gain.cancelAndHoldAtTime(t);
      amp.gain.setTargetAtTime(0, t, releaseTime / 4);
      stopAll(t + releaseTime * 1.3 + 0.05);
    },
    kill(at: number) {
      const t = Math.max(at, ctx.currentTime);
      amp.gain.cancelAndHoldAtTime(t);
      amp.gain.linearRampToValueAtTime(0, t + 0.012);
      stopAll(t + 0.02);
    },
  };
  // stop() można wywołać ponownie: obowiązuje ostatni czas (np. kill po wcześniej zaplanowanym release).
  function stopAll(at: number) {
    for (const n of nodes) {
      try {
        n.stop(at);
      } catch {
        // już zatrzymany
      }
    }
  }
  o1.onended = () => {
    voice.ended = true;
    amp.disconnect();
    voice.onEnded?.();
  };
  return voice;
}

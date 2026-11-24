import type { MasterParams } from './dsp/master';
import type { StripParams } from './dsp/strip';
import { GROUP_IDS, type Channel, type GroupId, type ProjectDoc } from '../project/types';
import mixerUrl from './worklets/mixer.worklet.ts?worker&url';

export interface MeterMessage {
  peakL: number;
  peakR: number;
  rmsL: number;
  rmsR: number;
  gr: number;
  clipped?: boolean;
  lufsM?: number;
  lufsS?: number;
  lufsI?: number;
}

export type MeterSink = (id: string, m: MeterMessage) => void;

interface ChannelNodes {
  duck: GainNode;
  strip: AudioWorkletNode;
  rev: GainNode;
  del: GainNode;
  group: GroupId;
  last: string;
  duckAmount: number;
}

const dbToGain = (db: number) => (db <= -59.9 ? 0 : 10 ** (db / 20));

/** Ładuje procesory miksera do kontekstu audio (raz na kontekst). */
export async function loadMixerWorklet(ctx: BaseAudioContext): Promise<void> {
  await ctx.audioWorklet.addModule(mixerUrl);
}

/**
 * Graf miksera: kanał (duck → pasek) → grupa → master → wyjście, plus wysyłki Reverb i Delay
 * (po faderze) z powrotami prosto do mastera. Działa też w OfflineAudioContext (eksport).
 */
export class MixerGraph {
  private readonly channels = new Map<string, ChannelNodes>();
  private readonly groups = new Map<GroupId, { node: AudioWorkletNode; last: string }>();
  private readonly master: AudioWorkletNode;
  private readonly reverb: AudioWorkletNode;
  private readonly delay: AudioWorkletNode;
  private readonly revSend: GainNode;
  private readonly delSend: GainNode;
  private readonly revReturn: GainNode;
  private readonly delReturn: GainNode;
  /** Wejście prosto do mastera (odsłuch w przeglądarce). */
  readonly previewInput: GainNode;
  private lastMaster = '';
  private lastFx = '';

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly onMeter: MeterSink | null,
    destination: AudioNode = ctx.destination,
  ) {
    const opts: AudioWorkletNodeOptions = {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
    };
    this.master = new AudioWorkletNode(ctx, 'sb-master', opts);
    this.master.connect(destination);
    this.listen(this.master, 'master');

    this.reverb = new AudioWorkletNode(ctx, 'sb-reverb', opts);
    this.delay = new AudioWorkletNode(ctx, 'sb-delay', opts);
    this.revSend = ctx.createGain();
    this.delSend = ctx.createGain();
    this.revReturn = ctx.createGain();
    this.delReturn = ctx.createGain();
    this.revSend.connect(this.reverb);
    this.delSend.connect(this.delay);
    this.reverb.connect(this.revReturn);
    this.delay.connect(this.delReturn);
    this.revReturn.connect(this.master);
    this.delReturn.connect(this.master);

    for (const g of GROUP_IDS) {
      const node = new AudioWorkletNode(ctx, 'sb-strip', opts);
      node.connect(this.master);
      this.listen(node, `group:${g}`);
      this.groups.set(g, { node, last: '' });
    }

    this.previewInput = ctx.createGain();
    this.previewInput.connect(this.master);
  }

  private listen(node: AudioWorkletNode, id: string): void {
    if (!this.onMeter) return;
    const sink = this.onMeter;
    node.port.onmessage = (e: MessageEvent<MeterMessage>) => sink(id, e.data);
  }

  /** Dopasowuje graf do projektu: nowe/usunięte kanały, grupy i ustawienia. */
  sync(doc: ProjectDoc): void {
    const anySolo = doc.channels.some((c) => c.solo);
    const ids = new Set(doc.channels.map((c) => c.id));
    for (const [id, n] of this.channels) {
      if (!ids.has(id)) {
        n.duck.disconnect();
        n.strip.disconnect();
        n.rev.disconnect();
        n.del.disconnect();
        n.strip.port.onmessage = null;
        this.channels.delete(id);
      }
    }
    const t = this.ctx.currentTime;
    for (const ch of doc.channels) {
      let n = this.channels.get(ch.id);
      if (!n) n = this.createChannel(ch);
      if (n.group !== ch.group) {
        n.strip.disconnect(this.groups.get(n.group)!.node);
        n.strip.connect(this.groups.get(ch.group)!.node);
        n.group = ch.group;
      }
      const params: StripParams = {
        trimDb: ch.mix.trim,
        hpf: ch.mix.hpf,
        low: ch.mix.low,
        mid: ch.mix.mid,
        high: ch.mix.high,
        comp: ch.mix.comp,
        sat: ch.mix.sat,
        volumeDb: ch.volume,
        pan: ch.pan,
        mute: anySolo ? !ch.solo : ch.mute,
      };
      const key = JSON.stringify(params);
      if (key !== n.last) {
        n.strip.port.postMessage({ type: 'set', params });
        n.last = key;
      }
      n.rev.gain.setTargetAtTime(ch.mix.reverb, t, 0.02);
      n.del.gain.setTargetAtTime(ch.mix.delay, t, 0.02);
      n.duckAmount = ch.mix.duck;
    }

    for (const g of GROUP_IDS) {
      const bus = doc.mixer.groups[g];
      const entry = this.groups.get(g)!;
      const params: StripParams = {
        trimDb: 0,
        hpf: 20,
        low: bus.low,
        mid: bus.mid,
        high: bus.high,
        comp: bus.comp,
        sat: 0,
        volumeDb: bus.volume,
        pan: bus.pan,
        mute: bus.mute,
      };
      const key = JSON.stringify(params);
      if (key !== entry.last) {
        entry.node.port.postMessage({ type: 'set', params });
        entry.last = key;
      }
    }

    const m = doc.mixer.master;
    const mp: MasterParams = { low: m.low, mid: m.mid, high: m.high, glue: m.glue, clipDb: m.clip, volumeDb: m.volume };
    const mk = JSON.stringify(mp);
    if (mk !== this.lastMaster) {
      this.master.port.postMessage({ type: 'set', params: mp });
      this.lastMaster = mk;
    }

    const fx = doc.mixer.fx;
    const fk = JSON.stringify([fx, doc.bpm]);
    if (fk !== this.lastFx) {
      this.reverb.port.postMessage({ type: 'set', size: fx.reverbSize, damp: fx.reverbDamp });
      this.delay.port.postMessage({ type: 'set', bpm: doc.bpm, time: fx.delayTime, feedback: fx.delayFeedback });
      this.revReturn.gain.setTargetAtTime(dbToGain(fx.reverbReturn), t, 0.02);
      this.delReturn.gain.setTargetAtTime(dbToGain(fx.delayReturn), t, 0.02);
      this.lastFx = fk;
    }
  }

  private createChannel(ch: Channel): ChannelNodes {
    const opts: AudioWorkletNodeOptions = {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
    };
    const duck = this.ctx.createGain();
    const strip = new AudioWorkletNode(this.ctx, 'sb-strip', opts);
    const rev = this.ctx.createGain();
    const del = this.ctx.createGain();
    rev.gain.value = ch.mix.reverb;
    del.gain.value = ch.mix.delay;
    duck.connect(strip);
    strip.connect(this.groups.get(ch.group)!.node);
    strip.connect(rev);
    strip.connect(del);
    rev.connect(this.revSend);
    del.connect(this.delSend);
    this.listen(strip, ch.id);
    const n: ChannelNodes = { duck, strip, rev, del, group: ch.group, last: '', duckAmount: ch.mix.duck };
    this.channels.set(ch.id, n);
    return n;
  }

  /** Wejście kanału (tu instrumenty podłączają swoje głosy). */
  channelInput(id: string): AudioNode | null {
    return this.channels.get(id)?.duck ?? null;
  }

  /**
   * „Duck from kick”: w chwili uderzenia kicka ścisza kanały z ustawionym duckingiem
   * i płynnie przywraca głośność (ok. 150 ms).
   */
  duckAt(time: number, velocity: number, kickChannelIds: ReadonlySet<string>): void {
    const t = Math.max(time, this.ctx.currentTime);
    for (const [id, n] of this.channels) {
      if (n.duckAmount <= 0.001 || kickChannelIds.has(id)) continue;
      const depth = Math.min(0.95, n.duckAmount * 0.9 * Math.min(1.2, velocity));
      n.duck.gain.setTargetAtTime(1 - depth, t, 0.003);
      n.duck.gain.setTargetAtTime(1, t + 0.035, 0.05);
    }
  }

  resetDuck(): void {
    const t = this.ctx.currentTime;
    for (const n of this.channels.values()) {
      n.duck.gain.cancelScheduledValues(t);
      n.duck.gain.setTargetAtTime(1, t, 0.01);
    }
  }

  resetLufs(): void {
    this.master.port.postMessage({ type: 'resetLufs' });
  }
}

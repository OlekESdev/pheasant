import type { MasterParams } from './dsp/master';
import type { StripParams } from './dsp/strip';
import { GROUP_IDS, type Channel, type GroupId, type ProjectDoc } from '../project/types';
import { autoToCutoff, autoToGain, autoToPan } from '../engine/sequence';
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
  reverb: number;
  delay: number;
}

const dbToGain = (db: number) => (db <= -59.9 ? 0 : 10 ** (db / 20));

const NODE_OPTS: AudioWorkletNodeOptions = {
  numberOfInputs: 1,
  numberOfOutputs: 1,
  outputChannelCount: [2],
  channelCount: 2,
  channelCountMode: 'explicit',
  channelInterpretation: 'speakers',
};

function stripParams(ch: Channel, anySolo: boolean): StripParams {
  return {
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
}

function busParams(bus: ProjectDoc['mixer']['groups'][GroupId]): StripParams {
  return { trimDb: 0, hpf: 20, low: bus.low, mid: bus.mid, high: bus.high, comp: bus.comp, sat: 0, volumeDb: bus.volume, pan: bus.pan, mute: bus.mute };
}

function masterParams(m: ProjectDoc['mixer']['master']): MasterParams {
  return { low: m.low, mid: m.mid, high: m.high, glue: m.glue, clipDb: m.clip, volumeDb: m.volume };
}

/** Węzeł procesora z ustawieniami startowymi (w eksporcie offline wiadomości mogą dojść za późno). */
function node(ctx: BaseAudioContext, name: string, processorOptions?: unknown): AudioWorkletNode {
  return new AudioWorkletNode(ctx, name, processorOptions === undefined ? NODE_OPTS : { ...NODE_OPTS, processorOptions });
}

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
  /** Filtr całego bitu przed masterem (automatyzacja „Master: filtr”, przejścia). */
  private readonly masterLpf: BiquadFilterNode;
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
  /** Parametry sterowane teraz automatyzacją (sync ich nie nadpisuje). */
  private readonly automated = new Set<string>();

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly onMeter: MeterSink | null,
    destination: AudioNode = ctx.destination,
    /** Projekt, którego ustawienia węzły dostają od razu przy tworzeniu. */
    initial?: ProjectDoc,
  ) {
    this.master = node(ctx, 'sb-master', initial ? { params: masterParams(initial.mixer.master) } : undefined);
    this.master.connect(destination);
    this.listen(this.master, 'master');
    this.masterLpf = ctx.createBiquadFilter();
    this.masterLpf.type = 'lowpass';
    this.masterLpf.frequency.value = 20000;
    this.masterLpf.Q.value = 0.7;
    this.masterLpf.connect(this.master);

    const fx = initial?.mixer.fx;
    this.reverb = node(ctx, 'sb-reverb', fx ? { size: fx.reverbSize, damp: fx.reverbDamp } : undefined);
    this.delay = node(ctx, 'sb-delay', fx && initial ? { bpm: initial.bpm, time: fx.delayTime, feedback: fx.delayFeedback } : undefined);
    this.revSend = ctx.createGain();
    this.delSend = ctx.createGain();
    this.revReturn = ctx.createGain();
    this.delReturn = ctx.createGain();
    if (fx) {
      this.revReturn.gain.value = dbToGain(fx.reverbReturn);
      this.delReturn.gain.value = dbToGain(fx.delayReturn);
    }
    this.revSend.connect(this.reverb);
    this.delSend.connect(this.delay);
    this.reverb.connect(this.revReturn);
    this.delay.connect(this.delReturn);
    this.revReturn.connect(this.masterLpf);
    this.delReturn.connect(this.masterLpf);

    for (const g of GROUP_IDS) {
      const n = node(ctx, 'sb-strip', initial ? { params: busParams(initial.mixer.groups[g]) } : undefined);
      n.connect(this.masterLpf);
      this.listen(n, `group:${g}`);
      this.groups.set(g, { node: n, last: '' });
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
      const params = stripParams(ch, anySolo);
      let n = this.channels.get(ch.id);
      if (!n) n = this.createChannel(ch, params);
      if (n.group !== ch.group) {
        n.strip.disconnect(this.groups.get(n.group)!.node);
        n.strip.connect(this.groups.get(ch.group)!.node);
        n.group = ch.group;
      }
      const key = JSON.stringify(params);
      if (key !== n.last) {
        n.strip.port.postMessage({ type: 'set', params });
        n.last = key;
      }
      if (!this.automated.has(`${ch.id}:reverb`)) n.rev.gain.setTargetAtTime(ch.mix.reverb, t, 0.02);
      if (!this.automated.has(`${ch.id}:delay`)) n.del.gain.setTargetAtTime(ch.mix.delay, t, 0.02);
      n.duckAmount = ch.mix.duck;
      n.reverb = ch.mix.reverb;
      n.delay = ch.mix.delay;
    }

    for (const g of GROUP_IDS) {
      const entry = this.groups.get(g)!;
      const params = busParams(doc.mixer.groups[g]);
      const key = JSON.stringify(params);
      if (key !== entry.last) {
        entry.node.port.postMessage({ type: 'set', params });
        entry.last = key;
      }
    }

    const mp = masterParams(doc.mixer.master);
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

  private createChannel(ch: Channel, params: StripParams): ChannelNodes {
    const duck = this.ctx.createGain();
    const strip = node(this.ctx, 'sb-strip', { params });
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
    const n: ChannelNodes = { duck, strip, rev, del, group: ch.group, last: '', duckAmount: ch.mix.duck, reverb: ch.mix.reverb, delay: ch.mix.delay };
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

  /** AudioParam sterowany automatyzacją dla klucza „kanał:parametr” albo „master:volume”. */
  private autoParam(key: string): { param: AudioParam; map: (v: number) => number } | null {
    if (key === 'master:volume') {
      const p = this.master.parameters.get('autoGain');
      return p ? { param: p, map: autoToGain } : null;
    }
    if (key === 'master:filter') return { param: this.masterLpf.frequency, map: autoToCutoff };
    const i = key.lastIndexOf(':');
    const n = this.channels.get(key.slice(0, i));
    if (!n) return null;
    switch (key.slice(i + 1)) {
      case 'volume': {
        const p = n.strip.parameters.get('autoGain');
        return p ? { param: p, map: autoToGain } : null;
      }
      case 'pan': {
        const p = n.strip.parameters.get('autoPan');
        return p ? { param: p, map: autoToPan } : null;
      }
      case 'filter': {
        const p = n.strip.parameters.get('autoLpf');
        return p ? { param: p, map: autoToCutoff } : null;
      }
      case 'reverb':
        return { param: n.rev.gain, map: (v) => v };
      case 'delay':
        return { param: n.del.gain, map: (v) => v };
      default:
        return null;
    }
  }

  /**
   * Ustawia wartość automatyzacji na czas `time`. Pierwsze wywołanie (jump) skacze do wartości,
   * kolejne płynnie przechodzą liniowo od poprzedniej.
   */
  automate(key: string, value: number, time: number, jump: boolean): void {
    const a = this.autoParam(key);
    if (!a) return;
    const v = a.map(value);
    const t = Math.max(time, this.ctx.currentTime);
    if (jump || !this.automated.has(key)) {
      a.param.cancelScheduledValues(t);
      a.param.setValueAtTime(v, t);
      this.automated.add(key);
    } else {
      a.param.linearRampToValueAtTime(v, t);
    }
  }

  /** Wyłącza automatyzację: wszystkie parametry wracają do neutralnych (lub do pokręteł w mikserze). */
  resetAutomation(): void {
    const t = this.ctx.currentTime;
    for (const key of this.automated) {
      const a = this.autoParam(key);
      if (!a) continue;
      a.param.cancelScheduledValues(t);
      const param = key.slice(key.lastIndexOf(':') + 1);
      const n = this.channels.get(key.slice(0, key.lastIndexOf(':')));
      const neutral =
        param === 'volume' ? 1 : param === 'pan' ? 0 : param === 'filter' ? 20000 : param === 'reverb' ? (n?.reverb ?? 0) : (n?.delay ?? 0);
      a.param.setTargetAtTime(neutral, t, 0.02);
    }
    this.automated.clear();
  }

  resetLufs(): void {
    this.master.port.postMessage({ type: 'resetLufs' });
  }
}

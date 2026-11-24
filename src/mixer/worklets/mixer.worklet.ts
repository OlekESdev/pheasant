// Procesory miksera działające w wątku audio (AudioWorklet). Cała matematyka jest w ../dsp (testowana).
import { PingPongDelay } from '../dsp/delay';
import { MasterDsp, type MasterParams } from '../dsp/master';
import { Reverb } from '../dsp/reverb';
import { StripDsp, type StripParams } from '../dsp/strip';
import type { DelayTime } from '../../project/types';

declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

/** Co ile próbek wysyłać odczyty mierników (~46 ms). */
const REPORT = 2048;
let zero = new Float32Array(128);

function io(inputs: Float32Array[][], outputs: Float32Array[][]) {
  const out = outputs[0];
  const outL = out?.[0];
  const outR = out?.[1] ?? outL;
  const n = outL?.length ?? 128;
  if (zero.length !== n) zero = new Float32Array(n);
  const inp = inputs[0];
  const inL = inp?.[0] ?? zero;
  const inR = inp?.[1] ?? inL;
  return { inL, inR, outL, outR };
}

class StripProcessor extends AudioWorkletProcessor {
  private readonly dsp = new StripDsp(sampleRate);
  private frames = 0;
  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ type: 'set'; params: StripParams }>) => {
      if (e.data.type === 'set') this.dsp.set(e.data.params);
    };
  }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const { inL, inR, outL, outR } = io(inputs, outputs);
    if (!outL || !outR) return true;
    this.dsp.process(inL, inR, outL, outR === outL ? new Float32Array(outL.length) : outR);
    this.frames += outL.length;
    if (this.frames >= REPORT) {
      this.frames = 0;
      this.port.postMessage({ ...this.dsp.meter.take(), gr: this.dsp.takeGr() });
    }
    return true;
  }
}

class MasterProcessor extends AudioWorkletProcessor {
  private readonly dsp = new MasterDsp(sampleRate);
  private frames = 0;
  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ type: 'set'; params: MasterParams } | { type: 'resetLufs' }>) => {
      if (e.data.type === 'set') this.dsp.set(e.data.params);
      else if (e.data.type === 'resetLufs') this.dsp.lufs.reset();
    };
  }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const { inL, inR, outL, outR } = io(inputs, outputs);
    if (!outL || !outR) return true;
    this.dsp.process(inL, inR, outL, outR === outL ? new Float32Array(outL.length) : outR);
    this.frames += outL.length;
    if (this.frames >= REPORT) {
      this.frames = 0;
      const l = this.dsp.lufs;
      this.port.postMessage({
        ...this.dsp.meter.take(),
        gr: this.dsp.takeGr(),
        clipped: this.dsp.takeClipped(),
        lufsM: l.momentary,
        lufsS: l.shortTerm,
        lufsI: l.integrated,
      });
    }
    return true;
  }
}

class ReverbProcessor extends AudioWorkletProcessor {
  private readonly dsp = new Reverb(sampleRate);
  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ type: 'set'; size: number; damp: number }>) => {
      if (e.data.type === 'set') this.dsp.set(e.data.size, e.data.damp);
    };
  }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const { inL, inR, outL, outR } = io(inputs, outputs);
    if (!outL || !outR) return true;
    this.dsp.process(inL, inR, outL, outR === outL ? new Float32Array(outL.length) : outR);
    return true;
  }
}

class DelayProcessor extends AudioWorkletProcessor {
  private readonly dsp = new PingPongDelay(sampleRate);
  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ type: 'set'; bpm: number; time: DelayTime; feedback: number }>) => {
      if (e.data.type === 'set') this.dsp.set(e.data.bpm, e.data.time, e.data.feedback);
    };
  }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const { inL, inR, outL, outR } = io(inputs, outputs);
    if (!outL || !outR) return true;
    this.dsp.process(inL, inR, outL, outR === outL ? new Float32Array(outL.length) : outR);
    return true;
  }
}

registerProcessor('sb-strip', StripProcessor);
registerProcessor('sb-master', MasterProcessor);
registerProcessor('sb-reverb', ReverbProcessor);
registerProcessor('sb-delay', DelayProcessor);

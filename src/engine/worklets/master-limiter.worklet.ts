// Ochronny limiter na wyjściu (AudioWorklet). Pilnuje, żeby sygnał nigdy nie przekroczył −0,3 dBFS,
// i co ok. 46 ms wysyła szczyty do miernika. Pełny master z kompresorem i LUFS dojdzie w etapie 4.

declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

const CEILING = 0.966; // −0,3 dBFS
const REPORT_FRAMES = 2048;

class MasterLimiter extends AudioWorkletProcessor {
  private gain = 1;
  private readonly release = 1 - Math.exp(-1 / (0.12 * sampleRate)); // 120 ms powrotu
  private peakL = 0;
  private peakR = 0;
  private clipped = false;
  private frames = 0;

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const inL = input?.[0];
    const inR = input?.[1] ?? inL;
    const outL = output[0]!;
    const outR = output[1] ?? outL;
    const n = outL.length;
    for (let i = 0; i < n; i++) {
      const l = inL ? inL[i]! : 0;
      const r = inR ? inR[i]! : 0;
      const pk = Math.max(Math.abs(l), Math.abs(r));
      if (pk > 1) this.clipped = true;
      const target = pk * this.gain > CEILING ? CEILING / pk : 1;
      if (target < this.gain) this.gain = target;
      else this.gain += (target - this.gain) * this.release;
      let ol = l * this.gain;
      let or = r * this.gain;
      if (ol > CEILING) ol = CEILING; else if (ol < -CEILING) ol = -CEILING;
      if (or > CEILING) or = CEILING; else if (or < -CEILING) or = -CEILING;
      outL[i] = ol;
      if (outR !== outL) outR[i] = or;
      const al = Math.abs(ol), ar = Math.abs(or);
      if (al > this.peakL) this.peakL = al;
      if (ar > this.peakR) this.peakR = ar;
    }
    this.frames += n;
    if (this.frames >= REPORT_FRAMES) {
      this.port.postMessage({ peakL: this.peakL, peakR: this.peakR, clipped: this.clipped, gr: this.gain });
      this.peakL = this.peakR = 0;
      this.clipped = false;
      this.frames = 0;
    }
    return true;
  }
}

registerProcessor('sb-master-limiter', MasterLimiter);

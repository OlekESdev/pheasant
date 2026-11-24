import type { DelayTime } from '../../project/types';

/** Długość opóźnienia w sekundach dla tempa i wartości rytmicznej. */
export function delaySeconds(bpm: number, time: DelayTime): number {
  const beat = 60 / bpm;
  return time === '1/8' ? beat / 2 : time === '3/16' ? beat * 0.75 : beat;
}

/** Delay ping-pong zsynchronizowany z tempem, z przyciemnianiem kolejnych powtórzeń. */
export class PingPongDelay {
  private readonly bl: Float32Array;
  private readonly br: Float32Array;
  private w = 0;
  private delay = 1;
  private feedback = 0.35;
  private lp = 0;

  constructor(private readonly sr: number, maxSeconds = 2.5) {
    const n = Math.ceil(maxSeconds * sr);
    this.bl = new Float32Array(n);
    this.br = new Float32Array(n);
  }

  set(bpm: number, time: DelayTime, feedback: number): void {
    this.delay = Math.max(1, Math.min(this.bl.length - 1, Math.round(delaySeconds(bpm, time) * this.sr)));
    this.feedback = Math.min(0.9, Math.max(0, feedback));
  }

  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array): void {
    const n = this.bl.length;
    for (let i = 0; i < outL.length; i++) {
      const rd = (this.w - this.delay + n) % n;
      const dl = this.bl[rd]!;
      const dr = this.br[rd]!;
      const x = ((inL[i] ?? 0) + (inR[i] ?? 0)) * 0.5;
      this.lp += 0.35 * (dr - this.lp); // przyciemnianie powtórzeń
      this.bl[this.w] = x + this.lp * this.feedback;
      this.br[this.w] = dl;
      this.w = (this.w + 1) % n;
      outL[i] = dl;
      outR[i] = dr;
    }
  }
}

import { Biquad } from '../../instruments/dsp/biquad';

export const EQ_LOW_HZ = 120;
export const EQ_MID_HZ = 1000;
export const EQ_HIGH_HZ = 8000;

/** 3-pasmowy EQ (półka niska, dzwon środka, półka wysoka) dla jednego kanału audio. */
export class ThreeBandEq {
  private readonly low: Biquad;
  private readonly mid: Biquad;
  private readonly high: Biquad;
  private active = false;

  constructor(private readonly sr: number) {
    this.low = new Biquad(sr, 'lowshelf', EQ_LOW_HZ, 0.7, 0);
    this.mid = new Biquad(sr, 'peaking', EQ_MID_HZ, 0.9, 0);
    this.high = new Biquad(sr, 'highshelf', EQ_HIGH_HZ, 0.7, 0);
  }

  set(lowDb: number, midDb: number, highDb: number): void {
    this.low.set('lowshelf', EQ_LOW_HZ, 0.7, lowDb);
    this.mid.set('peaking', EQ_MID_HZ, 0.9, midDb);
    this.high.set('highshelf', EQ_HIGH_HZ, 0.7, highDb);
    this.active = Math.abs(lowDb) > 0.01 || Math.abs(midDb) > 0.01 || Math.abs(highDb) > 0.01;
  }

  process(x: number): number {
    if (!this.active) return x;
    return this.high.process(this.mid.process(this.low.process(x)));
  }
}

import { Biquad } from '../../instruments/dsp/biquad';

// Miernik głośności LUFS wg ITU-R BS.1770 (ważenie K, bramkowanie): momentary 400 ms,
// short-term 3 s i integrated (cały utwór od startu).

const BLOCK_S = 0.1;
const MAX_BLOCKS = 36_000; // godzina

const toLufs = (ms: number) => (ms <= 0 ? -Infinity : -0.691 + 10 * Math.log10(ms));

export class LufsMeter {
  private readonly shelfL: Biquad;
  private readonly shelfR: Biquad;
  private readonly hpL: Biquad;
  private readonly hpR: Biquad;
  private readonly blockLen: number;
  private acc = 0;
  private count = 0;
  /** Ostatnie 30 bloków po 100 ms (suma średnich kwadratów L+P). */
  private recent: number[] = [];
  /** Moce okien 400 ms do bramkowania (co 100 ms). */
  private gated: number[] = [];

  constructor(sampleRate: number) {
    this.shelfL = new Biquad(sampleRate, 'highshelf', 1681.974, 0.7072, 3.9998);
    this.shelfR = new Biquad(sampleRate, 'highshelf', 1681.974, 0.7072, 3.9998);
    this.hpL = new Biquad(sampleRate, 'highpass', 38.135, 0.5003);
    this.hpR = new Biquad(sampleRate, 'highpass', 38.135, 0.5003);
    this.blockLen = Math.round(BLOCK_S * sampleRate);
  }

  add(l: number, r: number): void {
    const kl = this.hpL.process(this.shelfL.process(l));
    const kr = this.hpR.process(this.shelfR.process(r));
    this.acc += kl * kl + kr * kr;
    if (++this.count >= this.blockLen) {
      this.recent.push(this.acc / this.count);
      if (this.recent.length > 30) this.recent.shift();
      this.acc = 0;
      this.count = 0;
      if (this.recent.length >= 4) {
        const m = this.mean(4);
        if (toLufs(m) > -70 && this.gated.length < MAX_BLOCKS) this.gated.push(m);
      }
    }
  }

  private mean(last: number): number {
    const n = Math.min(last, this.recent.length);
    if (n === 0) return 0;
    let s = 0;
    for (let i = this.recent.length - n; i < this.recent.length; i++) s += this.recent[i]!;
    return s / n;
  }

  get momentary(): number {
    return this.recent.length >= 4 ? toLufs(this.mean(4)) : -Infinity;
  }

  get shortTerm(): number {
    return this.recent.length >= 4 ? toLufs(this.mean(30)) : -Infinity;
  }

  get integrated(): number {
    if (this.gated.length === 0) return -Infinity;
    let s = 0;
    for (const p of this.gated) s += p;
    const rel = toLufs(s / this.gated.length) - 10;
    let s2 = 0;
    let n2 = 0;
    for (const p of this.gated) {
      if (toLufs(p) > rel) {
        s2 += p;
        n2++;
      }
    }
    return n2 ? toLufs(s2 / n2) : -Infinity;
  }

  reset(): void {
    this.recent = [];
    this.gated = [];
    this.acc = 0;
    this.count = 0;
  }
}

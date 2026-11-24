// Pogłos typu Freeverb (8 filtrów grzebieniowych + 4 wszechprzepustowe na kanał).

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];
const SPREAD = 23;

class Comb {
  private readonly buf: Float32Array;
  private idx = 0;
  private store = 0;
  feedback = 0.84;
  damp = 0.2;
  constructor(size: number) {
    this.buf = new Float32Array(size);
  }
  process(x: number): number {
    const y = this.buf[this.idx]!;
    this.store = y * (1 - this.damp) + this.store * this.damp;
    this.buf[this.idx] = x + this.store * this.feedback;
    if (++this.idx >= this.buf.length) this.idx = 0;
    return y;
  }
}

class Allpass {
  private readonly buf: Float32Array;
  private idx = 0;
  constructor(size: number) {
    this.buf = new Float32Array(size);
  }
  process(x: number): number {
    const b = this.buf[this.idx]!;
    this.buf[this.idx] = x + b * 0.5;
    if (++this.idx >= this.buf.length) this.idx = 0;
    return b - x;
  }
}

export class Reverb {
  private readonly cl: Comb[];
  private readonly cr: Comb[];
  private readonly al: Allpass[];
  private readonly ar: Allpass[];

  constructor(sampleRate: number) {
    const k = sampleRate / 44_100;
    this.cl = COMBS.map((c) => new Comb(Math.round(c * k)));
    this.cr = COMBS.map((c) => new Comb(Math.round((c + SPREAD) * k)));
    this.al = ALLPASSES.map((a) => new Allpass(Math.round(a * k)));
    this.ar = ALLPASSES.map((a) => new Allpass(Math.round((a + SPREAD) * k)));
    this.set(0.6, 0.45);
  }

  /** size 0…1 (mały pokój → hala), damp 0…1 (jasny → ciemny). */
  set(size: number, damp: number): void {
    const fb = 0.7 + Math.min(1, Math.max(0, size)) * 0.28;
    const d = Math.min(1, Math.max(0, damp)) * 0.4;
    for (const c of [...this.cl, ...this.cr]) {
      c.feedback = fb;
      c.damp = d;
    }
  }

  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array): void {
    for (let i = 0; i < outL.length; i++) {
      const x = ((inL[i] ?? 0) + (inR[i] ?? 0)) * 0.015;
      let l = 0;
      let r = 0;
      for (let c = 0; c < this.cl.length; c++) {
        l += this.cl[c]!.process(x);
        r += this.cr[c]!.process(x);
      }
      for (let a = 0; a < this.al.length; a++) {
        l = this.al[a]!.process(l);
        r = this.ar[a]!.process(r);
      }
      outL[i] = l * 3;
      outR[i] = r * 3;
    }
  }
}

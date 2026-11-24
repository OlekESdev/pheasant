import { Compressor } from './compressor';
import { ThreeBandEq } from './eq';
import { LevelMeter } from './meter';
import { LufsMeter } from './lufs';

export interface MasterParams {
  low: number;
  mid: number;
  high: number;
  glue: number;
  /** Wejście soft clippera w dB (0…6). */
  clipDb: number;
  volumeDb: number;
}

/** Opóźnienie limitera (wyprzedzenie 2 ms) w próbkach. */
export const limiterLatency = (sr: number) => Math.max(1, Math.round(0.002 * sr));

/** Sufit limitera: −1 dBFS. */
export const CEILING = 10 ** (-1 / 20);
const KNEE = 0.8;

/** Miękkie obcinanie: liniowe do 0,8, powyżej łagodnie dochodzi do 1. */
export function softClip(x: number): number {
  const a = Math.abs(x);
  if (a <= KNEE) return x;
  return Math.sign(x) * (KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE)));
}

/**
 * Master: EQ → kompresor klejący → soft clipper → głośność → limiter z wyprzedzeniem (zawsze włączony)
 * → bezpiecznik twardego sufitu. Mierzy szczyty, redukcję i LUFS na wyjściu.
 */
export class MasterDsp {
  private readonly eqL: ThreeBandEq;
  private readonly eqR: ThreeBandEq;
  private readonly glue: Compressor;
  private p: MasterParams = { low: 0, mid: 0, high: 0, glue: 0, clipDb: 0, volumeDb: 0 };
  private vol = 1;
  private clipGain = 1;
  // limiter
  private readonly look: number;
  private readonly dl: Float32Array;
  private readonly dr: Float32Array;
  private readonly req: Float32Array;
  private pos = 0;
  private limGain = 1;
  private readonly limAtk: number;
  private readonly limRel: number;
  private maxGr = 0;
  private clipped = false;
  readonly meter = new LevelMeter();
  readonly lufs: LufsMeter;

  constructor(private readonly sr: number) {
    this.eqL = new ThreeBandEq(sr);
    this.eqR = new ThreeBandEq(sr);
    this.glue = new Compressor(sr);
    this.look = limiterLatency(sr);
    this.dl = new Float32Array(this.look);
    this.dr = new Float32Array(this.look);
    this.req = new Float32Array(this.look).fill(1);
    this.limAtk = 1 - Math.exp(-1 / (0.0005 * sr));
    this.limRel = 1 - Math.exp(-1 / (0.08 * sr));
    this.lufs = new LufsMeter(sr);
    this.set(this.p);
  }

  set(p: MasterParams): void {
    this.p = { ...p };
    this.eqL.set(p.low, p.mid, p.high);
    this.eqR.set(p.low, p.mid, p.high);
    const g = Math.min(1, Math.max(0, p.glue));
    this.glue.set({ threshold: -g * 16, ratio: 2, attack: 0.01, release: 0.15, makeup: g * 4, knee: 6 });
  }

  /** @param autoGain automatyzacja głośności mastera (mnożnik 0…1). */
  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, autoGain = 1): void {
    const n = outL.length;
    const tVol = (this.p.volumeDb <= -59.9 ? 0 : 10 ** (this.p.volumeDb / 20)) * autoGain;
    const tClip = 10 ** (this.p.clipDb / 20);
    const dVol = (tVol - this.vol) / n;
    const dClip = (tClip - this.clipGain) / n;
    const useGlue = this.p.glue > 0.001;
    for (let i = 0; i < n; i++) {
      let l = this.eqL.process(inL[i] ?? 0);
      let r = this.eqR.process(inR[i] ?? 0);
      if (useGlue) {
        const g = this.glue.process(Math.max(Math.abs(l), Math.abs(r)));
        l *= g;
        r *= g;
      }
      this.clipGain += dClip;
      this.vol += dVol;
      if (Math.abs(l) > 1 || Math.abs(r) > 1) this.clipped = true;
      l = softClip(l * this.clipGain) * this.vol;
      r = softClip(r * this.clipGain) * this.vol;

      // Limiter: wymagane wzmocnienie dla wchodzącej próbki, minimum z okna wyprzedzenia.
      const pk = Math.max(Math.abs(l), Math.abs(r));
      this.req[this.pos] = pk > CEILING ? CEILING / pk : 1;
      let target = 1;
      for (let k = 0; k < this.look; k++) if (this.req[k]! < target) target = this.req[k]!;
      this.limGain += (target - this.limGain) * (target < this.limGain ? this.limAtk : this.limRel);
      const ol = this.dl[this.pos]!;
      const or = this.dr[this.pos]!;
      this.dl[this.pos] = l;
      this.dr[this.pos] = r;
      this.pos = (this.pos + 1) % this.look;
      let yl = ol * this.limGain;
      let yr = or * this.limGain;
      // Bezpiecznik: nic nie wyjdzie ponad sufit.
      if (yl > CEILING) yl = CEILING; else if (yl < -CEILING) yl = -CEILING;
      if (yr > CEILING) yr = CEILING; else if (yr < -CEILING) yr = -CEILING;
      outL[i] = yl;
      outR[i] = yr;
      this.meter.add(yl, yr);
      this.lufs.add(yl, yr);
    }
    const gr = -20 * Math.log10(Math.max(1e-6, this.limGain)) + (useGlue ? this.glue.reduction : 0);
    if (gr > this.maxGr) this.maxGr = gr;
  }

  takeGr(): number {
    const g = this.maxGr;
    this.maxGr = 0;
    return g;
  }

  /** Czy od ostatniego odczytu sygnał przed clipperem przekroczył 0 dBFS. */
  takeClipped(): boolean {
    const c = this.clipped;
    this.clipped = false;
    return c;
  }
}

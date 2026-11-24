import { Biquad } from '../../instruments/dsp/biquad';
import { Compressor, compFromAmount } from './compressor';
import { ThreeBandEq } from './eq';
import { LevelMeter } from './meter';

/** Parametry paska (kanał albo grupa). Wartości jak w projekcie, ale już przeliczone. */
export interface StripParams {
  trimDb: number;
  hpf: number;
  low: number;
  mid: number;
  high: number;
  comp: number;
  sat: number;
  /** Fader w dB (−60 = cisza). */
  volumeDb: number;
  pan: number;
  mute: boolean;
}

export const DEFAULT_STRIP: StripParams = { trimDb: 0, hpf: 20, low: 0, mid: 0, high: 0, comp: 0, sat: 0, volumeDb: 0, pan: 0, mute: false };

const dbToGain = (db: number) => (db <= -59.9 ? 0 : 10 ** (db / 20));

/** Panorama o stałej mocy, środek = 0 dB w obu kanałach. */
export function panGains(pan: number): [number, number] {
  const th = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  return [Math.min(1, Math.SQRT2 * Math.cos(th)), Math.min(1, Math.SQRT2 * Math.sin(th))];
}

/**
 * Pasek miksera: trim → HPF → EQ → kompresor → saturacja → panorama → fader, z miernikami.
 * Przetwarza bloki stereo; zmiany głośności są wygładzane w obrębie bloku (bez trzasków).
 */
export class StripDsp {
  private p: StripParams = { ...DEFAULT_STRIP };
  private readonly hpL: Biquad;
  private readonly hpR: Biquad;
  private readonly eqL: ThreeBandEq;
  private readonly eqR: ThreeBandEq;
  private readonly comp: Compressor;
  private gainL = 1;
  private gainR = 1;
  private trim = 1;
  readonly meter = new LevelMeter();
  private maxGr = 0;

  constructor(private readonly sr: number) {
    this.hpL = new Biquad(sr, 'highpass', 20, Math.SQRT1_2);
    this.hpR = new Biquad(sr, 'highpass', 20, Math.SQRT1_2);
    this.eqL = new ThreeBandEq(sr);
    this.eqR = new ThreeBandEq(sr);
    this.comp = new Compressor(sr);
    this.set(DEFAULT_STRIP);
  }

  set(p: StripParams): void {
    if (p.hpf !== this.p.hpf) {
      this.hpL.set('highpass', p.hpf, Math.SQRT1_2);
      this.hpR.set('highpass', p.hpf, Math.SQRT1_2);
    }
    this.eqL.set(p.low, p.mid, p.high);
    this.eqR.set(p.low, p.mid, p.high);
    this.comp.set(compFromAmount(p.comp));
    this.p = { ...p };
  }

  private targets(): [number, number, number] {
    const [pl, pr] = panGains(this.p.pan);
    const g = this.p.mute ? 0 : dbToGain(this.p.volumeDb);
    return [g * pl, g * pr, dbToGain(this.p.trimDb)];
  }

  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array): void {
    const n = outL.length;
    const [tL, tR, tTrim] = this.targets();
    const dL = (tL - this.gainL) / n;
    const dR = (tR - this.gainR) / n;
    const dT = (tTrim - this.trim) / n;
    const useHpf = this.p.hpf > 20.5;
    const useComp = this.p.comp > 0.001;
    const sat = this.p.sat;
    const drive = 1 + sat * 5;
    const norm = 1 / Math.tanh(drive);
    for (let i = 0; i < n; i++) {
      this.trim += dT;
      let l = (inL[i] ?? 0) * this.trim;
      let r = (inR[i] ?? 0) * this.trim;
      if (useHpf) {
        l = this.hpL.process(l);
        r = this.hpR.process(r);
      }
      l = this.eqL.process(l);
      r = this.eqR.process(r);
      if (useComp) {
        const g = this.comp.process(Math.max(Math.abs(l), Math.abs(r)));
        l *= g;
        r *= g;
      }
      if (sat > 0.001) {
        l = Math.tanh(l * drive) * norm;
        r = Math.tanh(r * drive) * norm;
      }
      this.gainL += dL;
      this.gainR += dR;
      l *= this.gainL;
      r *= this.gainR;
      outL[i] = l;
      outR[i] = r;
      this.meter.add(l, r);
    }
    if (useComp && this.comp.reduction > this.maxGr) this.maxGr = this.comp.reduction;
  }

  /** Redukcja kompresora (dB) od ostatniego odczytu. */
  takeGr(): number {
    const g = this.maxGr;
    this.maxGr = 0;
    return g;
  }
}

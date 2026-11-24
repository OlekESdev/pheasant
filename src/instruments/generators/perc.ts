import { Biquad } from '../dsp/biquad';
import { mulberry32 } from '../dsp/random';
import { applyFades, expEnv, normalize, sanitize, softClip } from '../dsp/util';
import { jitterParams, resolveParams, type GeneratorDef, type ParamSpec } from '../types';

const PARAMS: readonly ParamSpec[] = [
  { id: 'tune', min: 80, max: 1400, default: 420, unit: 'Hz', curve: 'log' },
  { id: 'decay', min: 0.03, max: 0.8, default: 0.15, unit: 's', curve: 'log' },
  { id: 'shape', min: 0, max: 1, default: 0.3, unit: '%' },
  { id: 'noise', min: 0, max: 1, default: 0.2, unit: '%' },
  { id: 'bend', min: 0, max: 1, default: 0.3, unit: '%' },
];

export const perc: GeneratorDef = {
  kind: 'perc',
  engine: 'buffer',
  tonal: false,
  mono: false,
  params: PARAMS,
  render(raw, { sampleRate: sr, seed }) {
    const p = resolveParams(PARAMS, raw);
    const rng = mulberry32(seed);
    const tune = p['tune']!, decay = p['decay']!, shape = p['shape']!, noiseAmt = p['noise']!, bend = p['bend']!;
    const len = Math.ceil((decay * 1.1 + 0.03) * sr);
    const out = new Float32Array(len);
    const nf = new Biquad(sr, 'bandpass', tune * (2 + rng()), 1.2);
    let ph = rng();
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const f = tune * (1 + bend * 1.5 * Math.exp(-t / 0.015));
      ph = (ph + f / sr) % 1;
      const sine = Math.sin(2 * Math.PI * ph);
      const tri = 1 - 4 * Math.abs(ph - 0.5);
      const osc = sine * (1 - shape) + softClip(tri * (1 + shape * 3), 2) * shape;
      const n = nf.process(rng() * 2 - 1) * Math.exp(-t / (decay * 0.35)) * noiseAmt * 2;
      out[i] = (osc * expEnv(t, decay) + n) * (t < 0.001 ? t / 0.001 : 1);
    }
    return applyFades(normalize(sanitize(out)), sr, 0.1, 8);
  },
  randomize: (rng, current) => jitterParams(PARAMS, rng, current),
};

import { Biquad } from '../dsp/biquad';
import { mulberry32 } from '../dsp/random';
import { applyFades, expEnv, normalize, sanitize, softClip } from '../dsp/util';
import { jitterParams, resolveParams, type GeneratorDef, type ParamSpec } from '../types';

const PARAMS: readonly ParamSpec[] = [
  { id: 'tune', min: 140, max: 320, default: 200, unit: 'Hz', curve: 'log' },
  { id: 'tone', min: 0, max: 1, default: 0.55, unit: '%' },
  { id: 'snappy', min: 0, max: 1, default: 0.65, unit: '%' },
  { id: 'body', min: 0, max: 1, default: 0.5, unit: '%' },
  { id: 'decay', min: 0.06, max: 0.6, default: 0.2, unit: 's', curve: 'log' },
];

export const snare: GeneratorDef = {
  kind: 'snare',
  engine: 'buffer',
  tonal: false,
  mono: false,
  params: PARAMS,
  render(raw, { sampleRate: sr, seed }) {
    const p = resolveParams(PARAMS, raw);
    const rng = mulberry32(seed);
    const tune = p['tune']!, tone = p['tone']!, snappy = p['snappy']!, body = p['body']!, decay = p['decay']!;
    const len = Math.ceil((decay * 1.3 + 0.05) * sr);
    const out = new Float32Array(len);
    const hp = new Biquad(sr, 'highpass', 900 + 900 * rng(), 0.7);
    const lp = new Biquad(sr, 'lowpass', 3500 + tone * 9000, 0.7);
    const ratio = 1.47 + 0.1 * rng();
    let ph1 = 0, ph2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const drop = 1 + 0.35 * Math.exp(-t / 0.012);
      ph1 += (2 * Math.PI * tune * drop) / sr;
      ph2 += (2 * Math.PI * tune * ratio * drop) / sr;
      const bodyEnv = expEnv(t, decay * 0.55);
      const tonal = (Math.sin(ph1) * 0.7 + Math.sin(ph2) * 0.35) * bodyEnv * (0.25 + body);
      const noiseEnv = expEnv(t, decay * 1.15);
      const noise = lp.process(hp.process(rng() * 2 - 1)) * noiseEnv * (0.2 + snappy * 1.4);
      out[i] = softClip(tonal + noise, 1.6);
    }
    return applyFades(normalize(sanitize(out)), sr, 0.2, 10);
  },
  randomize: (rng, current) => jitterParams(PARAMS, rng, current),
};

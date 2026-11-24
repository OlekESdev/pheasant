import { Biquad } from '../dsp/biquad';
import { mulberry32 } from '../dsp/random';
import { applyFades, expEnv, normalize, sanitize } from '../dsp/util';
import { jitterParams, resolveParams, type GeneratorDef, type ParamSpec } from '../types';

const PARAMS: readonly ParamSpec[] = [
  { id: 'tune', min: 0.7, max: 1.6, default: 1, unit: '%' },
  { id: 'decay', min: 0.02, max: 1.2, default: 0.06, unit: 's', curve: 'log' },
  { id: 'metal', min: 0, max: 1, default: 0.6, unit: '%' },
  { id: 'tone', min: 4000, max: 11000, default: 7500, unit: 'Hz', curve: 'log' },
];

// Częstotliwości metalicznych oscylatorów jak w klasycznym automacie perkusyjnym.
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];

export const hat: GeneratorDef = {
  kind: 'hat',
  engine: 'buffer',
  tonal: false,
  mono: false,
  params: PARAMS,
  render(raw, { sampleRate: sr, seed }) {
    const p = resolveParams(PARAMS, raw);
    const rng = mulberry32(seed);
    const tune = p['tune']!, decay = p['decay']!, metal = p['metal']!, tone = p['tone']!;
    const len = Math.ceil((decay * 1.2 + 0.02) * sr);
    const out = new Float32Array(len);
    const bp = new Biquad(sr, 'bandpass', 10000, 0.9);
    const hp1 = new Biquad(sr, 'highpass', tone, 0.7);
    const hp2 = new Biquad(sr, 'highpass', tone, 0.7);
    const freqs = METAL.map((f) => f * tune * (0.98 + 0.04 * rng()));
    const phases = freqs.map(() => rng());
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      let sq = 0;
      for (let k = 0; k < freqs.length; k++) {
        const ph = (phases[k]! + (freqs[k]! * t)) % 1;
        sq += ph < 0.5 ? 1 : -1;
      }
      sq /= freqs.length;
      const noise = rng() * 2 - 1;
      const src = bp.process(sq * metal + noise * (1 - metal) * 0.8);
      const env = t < 0.0015 ? t / 0.0015 : expEnv(t - 0.0015, decay);
      out[i] = hp2.process(hp1.process(src)) * env;
    }
    return applyFades(normalize(sanitize(out)), sr, 0.1, Math.min(10, decay * 200));
  },
  randomize: (rng, current) => jitterParams(PARAMS, rng, current, 0.25),
};

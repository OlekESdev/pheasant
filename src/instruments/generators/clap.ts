import { Biquad } from '../dsp/biquad';
import { mulberry32 } from '../dsp/random';
import { applyFades, expEnv, normalize, sanitize } from '../dsp/util';
import { jitterParams, resolveParams, type GeneratorDef, type ParamSpec } from '../types';

const PARAMS: readonly ParamSpec[] = [
  { id: 'tone', min: 700, max: 3000, default: 1300, unit: 'Hz', curve: 'log' },
  { id: 'spread', min: 4, max: 22, default: 10, unit: 'ms' },
  { id: 'decay', min: 0.08, max: 0.8, default: 0.25, unit: 's', curve: 'log' },
  { id: 'room', min: 0, max: 1, default: 0.3, unit: '%' },
];

export const clap: GeneratorDef = {
  kind: 'clap',
  engine: 'buffer',
  tonal: false,
  mono: false,
  params: PARAMS,
  render(raw, { sampleRate: sr, seed }) {
    const p = resolveParams(PARAMS, raw);
    const rng = mulberry32(seed);
    const tone = p['tone']!, spread = p['spread']! / 1000, decay = p['decay']!, room = p['room']!;
    const bursts = 4;
    const tailStart = spread * (bursts - 1);
    const len = Math.ceil((tailStart + decay * (1 + room) + 0.05) * sr);
    const out = new Float32Array(len);
    const bp = new Biquad(sr, 'bandpass', tone, 1.1);
    const hp = new Biquad(sr, 'highpass', 400, 0.7);
    const offsets = Array.from({ length: bursts }, (_, k) => k * spread * (0.8 + 0.4 * rng()));
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      let env = 0;
      for (const o of offsets) if (t >= o) env = Math.max(env, Math.exp(-(t - o) / 0.0055));
      if (t >= tailStart) env = Math.max(env, 0.75 * expEnv(t - tailStart, decay));
      if (t >= tailStart) env += room * 0.25 * expEnv(t - tailStart, decay * 2);
      out[i] = hp.process(bp.process(rng() * 2 - 1)) * env;
    }
    return applyFades(normalize(sanitize(out)), sr, 0.1, 12);
  },
  randomize: (rng, current) => jitterParams(PARAMS, rng, current),
};

import { Biquad } from '../dsp/biquad';
import { mulberry32 } from '../dsp/random';
import { applyFades, expEnv, normalize, sanitize, softClip } from '../dsp/util';
import { jitterParams, resolveParams, type GeneratorDef, type ParamSpec } from '../types';

const PARAMS: readonly ParamSpec[] = [
  { id: 'tune', min: 35, max: 90, default: 50, unit: 'Hz', curve: 'log' },
  { id: 'punch', min: 0, max: 1, default: 0.6, unit: '%' },
  { id: 'decay', min: 0.12, max: 1.6, default: 0.45, unit: 's', curve: 'log' },
  { id: 'click', min: 0, max: 1, default: 0.35, unit: '%' },
  { id: 'drive', min: 0, max: 1, default: 0.25, unit: '%' },
];

export const kick: GeneratorDef = {
  kind: 'kick',
  engine: 'buffer',
  tonal: false,
  mono: false,
  params: PARAMS,
  render(raw, { sampleRate: sr, seed }) {
    const p = resolveParams(PARAMS, raw);
    const rng = mulberry32(seed);
    const tune = p['tune']!, punch = p['punch']!, decay = p['decay']!, click = p['click']!, drive = p['drive']!;
    const len = Math.ceil((decay + 0.06) * sr);
    const out = new Float32Array(len);
    const startFreq = tune * (1.5 + punch * 7);
    const pitchTau = (0.018 + 0.035 * (1 - punch)) * (0.9 + 0.2 * rng());
    const clickHp = new Biquad(sr, 'highpass', 1800 + 1500 * rng(), 0.8);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const f = tune + (startFreq - tune) * Math.exp(-t / pitchTau);
      phase += (2 * Math.PI * f) / sr;
      const hold = t < 0.008 ? 1 : expEnv(t - 0.008, decay);
      let x = Math.sin(phase) * hold;
      const n = clickHp.process(rng() * 2 - 1) * Math.exp(-t / 0.0025) * click * 0.9;
      x += n;
      out[i] = softClip(x, 1 + drive * 7);
    }
    return applyFades(normalize(sanitize(out)), sr, 0.2, 10);
  },
  randomize: (rng, current) => jitterParams(PARAMS, rng, current),
};

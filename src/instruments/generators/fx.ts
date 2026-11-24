import { Biquad } from '../dsp/biquad';
import { mulberry32 } from '../dsp/random';
import { applyFades, normalize, sanitize } from '../dsp/util';
import { jitterParams, resolveParams, type GeneratorDef, type ParamSpec } from '../types';

const PARAMS: readonly ParamSpec[] = [
  { id: 'length', min: 0.2, max: 4, default: 1.5, unit: 's', curve: 'log' },
  { id: 'direction', min: 0, max: 1, default: 1, unit: '%' },
  { id: 'tone', min: 0, max: 1, default: 0.5, unit: '%' },
  { id: 'noise', min: 0, max: 1, default: 0.7, unit: '%' },
];

/** Efekty przejść: riser (w górę) lub downlifter (w dół), szum z filtrem plus ton. */
export const fx: GeneratorDef = {
  kind: 'fx',
  engine: 'buffer',
  tonal: false,
  mono: false,
  params: PARAMS,
  render(raw, { sampleRate: sr, seed }) {
    const p = resolveParams(PARAMS, raw);
    const rng = mulberry32(seed);
    const length = p['length']!, dir = p['direction']!, tone = p['tone']!, noiseAmt = p['noise']!;
    const len = Math.ceil(length * sr);
    const out = new Float32Array(len);
    const bp = new Biquad(sr, 'bandpass', 500, 2 + tone * 6);
    const lo = 200 + 300 * rng(), hi = 4000 + tone * 8000;
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      const pos = dir >= 0.5 ? x : 1 - x;
      const f = lo * (hi / lo) ** pos;
      if (i % 32 === 0) bp.set('bandpass', f, 2 + tone * 6);
      ph += (2 * Math.PI * f * 0.25) / sr;
      const amp = dir >= 0.5 ? x ** 1.5 : (1 - x) ** 1.5;
      const n = bp.process(rng() * 2 - 1) * noiseAmt * 3;
      const s = Math.sin(ph) * (1 - noiseAmt) * 0.6;
      out[i] = (n + s) * amp;
    }
    return applyFades(normalize(sanitize(out)), sr, 2, 30);
  },
  randomize: (rng, current) => jitterParams(PARAMS, rng, current),
};

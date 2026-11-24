import { Biquad } from '../dsp/biquad';
import { mulberry32 } from '../dsp/random';
import { applyFades, expEnv, midiToFreq, normalize, sanitize, softClip } from '../dsp/util';
import { jitterParams, resolveParams, type GeneratorDef, type ParamSpec } from '../types';

const PARAMS: readonly ParamSpec[] = [
  { id: 'decay', min: 0.25, max: 3.5, default: 1.4, unit: 's', curve: 'log' },
  { id: 'punch', min: 0, max: 1, default: 0.45, unit: '%' },
  { id: 'drive', min: 0, max: 1, default: 0.35, unit: '%' },
  { id: 'tone', min: 150, max: 6000, default: 1200, unit: 'Hz', curve: 'log' },
  { id: 'click', min: 0, max: 1, default: 0.2, unit: '%' },
  { id: 'glide', min: 0.02, max: 0.5, default: 0.09, unit: 's', curve: 'log', playback: true },
];

/** 808: sinus z obwiednią wysokości, nasyceniem i filtrem. Glide (podjazd wysokości) robi silnik przy nutach „slide”. */
export const bass808: GeneratorDef = {
  kind: 'bass808',
  engine: 'buffer',
  tonal: true,
  mono: true,
  params: PARAMS,
  render(raw, { sampleRate: sr, seed, midi }) {
    const p = resolveParams(PARAMS, raw);
    const rng = mulberry32(seed);
    const decay = p['decay']!, punch = p['punch']!, drive = p['drive']!, tone = p['tone']!, click = p['click']!;
    const f0 = midiToFreq(midi);
    const len = Math.ceil((decay + 0.08) * sr);
    const out = new Float32Array(len);
    const lp = new Biquad(sr, 'lowpass', tone, 0.75);
    const clickHp = new Biquad(sr, 'highpass', 2500, 0.7);
    const startMul = 1 + punch * 2.5;
    const tau = 0.025 + 0.02 * rng();
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const f = f0 * (1 + (startMul - 1) * Math.exp(-t / tau));
      ph += (2 * Math.PI * f) / sr;
      const env = t < 0.004 ? t / 0.004 : expEnv(t - 0.004, decay);
      let x = Math.sin(ph) * env;
      x = softClip(x, 1 + drive * 9);
      x = lp.process(x);
      x += clickHp.process(rng() * 2 - 1) * Math.exp(-t / 0.002) * click * 0.5;
      out[i] = x;
    }
    return applyFades(normalize(sanitize(out)), sr, 0.3, 20);
  },
  randomize: (rng, current) => jitterParams(PARAMS, rng, current),
};

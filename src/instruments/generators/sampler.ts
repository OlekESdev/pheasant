import { jitterParams, type GeneratorDef, type ParamSpec } from '../types';

// Sampler: gra pociętą pętlę albo własny plik. Kawałki (slices) leżą pod kolejnymi klawiszami od C3.

export const SLICE_ROOT = 48; // C3
/** Gdy próbka nie jest pocięta, gra chromatycznie: C4 = oryginalna wysokość. */
export const CHROMATIC_ROOT = 60;

const PARAMS: readonly ParamSpec[] = [
  { id: 'pitch', min: -12, max: 12, default: 0, unit: 'st' },
  { id: 'attack', min: 0.001, max: 0.4, default: 0.003, unit: 's', curve: 'log' },
  { id: 'release', min: 0.01, max: 1.5, default: 0.04, unit: 's', curve: 'log' },
  { id: 'tone', min: 300, max: 20000, default: 20000, unit: 'Hz', curve: 'log' },
];

export const sampler: GeneratorDef = {
  kind: 'sampler',
  engine: 'sampler',
  tonal: true,
  mono: false,
  params: PARAMS,
  render: () => new Float32Array(0),
  randomize: (rng, current) => jitterParams(PARAMS, rng, current, 0.15),
};

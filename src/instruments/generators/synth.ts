import { jitterParams, type GeneratorDef, type ParamSpec } from '../types';

// Syntezator polifoniczny grany na żywo (węzły Web Audio budowane przez silnik dla każdej nuty).
// Pokrętła: filtr i obwiednia. Ukryte parametry (kształt fal, drugi oscylator, formanty) ustawia preset.

export const WAVES = ['sine', 'triangle', 'sawtooth', 'square'] as const;

const PARAMS: readonly ParamSpec[] = [
  { id: 'cutoff', min: 120, max: 16000, default: 2800, unit: 'Hz', curve: 'log' },
  { id: 'reso', min: 0, max: 1, default: 0.15, unit: '%' },
  { id: 'attack', min: 0.002, max: 2.5, default: 0.01, unit: 's', curve: 'log' },
  { id: 'decay', min: 0.03, max: 4, default: 0.6, unit: 's', curve: 'log' },
  { id: 'sustain', min: 0, max: 1, default: 0.6, unit: '%' },
  { id: 'release', min: 0.01, max: 5, default: 0.35, unit: 's', curve: 'log' },
  // ukryte, z presetu
  { id: 'wave1', min: 0, max: 3, default: 2, unit: '%', hidden: true },
  { id: 'wave2', min: 0, max: 3, default: 2, unit: '%', hidden: true },
  { id: 'semi2', min: -24, max: 24, default: 0, unit: 'st', hidden: true },
  { id: 'detune', min: 0, max: 50, default: 8, unit: '%', hidden: true },
  { id: 'mix', min: 0, max: 1, default: 0.5, unit: '%', hidden: true },
  { id: 'envAmt', min: 0, max: 1, default: 0.3, unit: '%', hidden: true },
  { id: 'vibrato', min: 0, max: 1, default: 0, unit: '%', hidden: true },
  { id: 'formant', min: 0, max: 1, default: 0, unit: '%', hidden: true },
  { id: 'level', min: 0, max: 1, default: 0.5, unit: '%', hidden: true },
];

export const synth: GeneratorDef = {
  kind: 'synth',
  engine: 'synth',
  tonal: true,
  mono: false,
  params: PARAMS,
  render: () => new Float32Array(0),
  randomize: (rng, current) => jitterParams(PARAMS, rng, current, 0.25),
};

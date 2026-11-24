import type { Rng } from './dsp/random';

export type GeneratorKind = 'kick' | 'snare' | 'clap' | 'hat' | 'perc' | 'bass808' | 'fx' | 'synth' | 'sampler';

/** Jak instrument gra: wyrenderowany bufor, syntezator na żywo albo sampler z pociętą pętlą. */
export type EngineKind = 'buffer' | 'synth' | 'sampler';

export type ParamUnit = 'Hz' | 's' | 'ms' | '%' | 'st';

/** Opis jednego pokrętła. Nazwa wyświetlana pochodzi z pliku z tekstami (pl.params[id]). */
export interface ParamSpec {
  id: string;
  min: number;
  max: number;
  default: number;
  unit: ParamUnit;
  /** 'log' dla częstotliwości i czasów: pokrętło porusza się równomiernie w skali logarytmicznej. */
  curve?: 'lin' | 'log';
  /** Parametr ustawiany przez preset, bez pokrętła (np. kształt fali). */
  hidden?: boolean;
  /** Parametr działa przy odtwarzaniu, nie zmienia wyrenderowanego dźwięku (np. glide). */
  playback?: boolean;
}

export type Params = Record<string, number>;

export interface RenderContext {
  sampleRate: number;
  seed: number;
  /** Wysokość nuty (MIDI) dla dźwięków tonalnych, np. 808. */
  midi: number;
}

export interface GeneratorDef {
  kind: GeneratorKind;
  engine: EngineKind;
  /** Czy instrument gra tonalnie (nuta ma znaczenie). */
  tonal: boolean;
  /** Czy nowa nuta ucina poprzednią (np. 808). */
  mono: boolean;
  params: readonly ParamSpec[];
  /** Tylko dla engine === 'buffer'. */
  render(params: Params, ctx: RenderContext): Float32Array;
  /** Losuje parametry w rozsądnym zakresie dla przycisku „Wariant”. */
  randomize(rng: Rng, current: Params): Params;
}

/** Wartości parametrów uzupełnione domyślnymi i przycięte do zakresu. */
export function resolveParams(specs: readonly ParamSpec[], params: Params): Params {
  const out: Params = {};
  for (const s of specs) {
    const v = params[s.id];
    out[s.id] = typeof v === 'number' && Number.isFinite(v) ? Math.min(s.max, Math.max(s.min, v)) : s.default;
  }
  return out;
}

export function defaultParams(specs: readonly ParamSpec[]): Params {
  return Object.fromEntries(specs.map((s) => [s.id, s.default]));
}

/** Losowanie wokół bieżących wartości (zakres ±spread szerokości), żeby wariant był podobny, ale inny. */
export function jitterParams(specs: readonly ParamSpec[], rng: Rng, current: Params, spread = 0.35): Params {
  const base = resolveParams(specs, current);
  const out: Params = {};
  for (const s of specs) {
    const v = base[s.id] ?? s.default;
    if (s.hidden) {
      out[s.id] = v;
      continue;
    }
    if (s.curve === 'log' && s.min > 0) {
      const lv = Math.log(v), lmin = Math.log(s.min), lmax = Math.log(s.max);
      const nv = lv + (rng() * 2 - 1) * spread * (lmax - lmin);
      out[s.id] = Math.exp(Math.min(lmax, Math.max(lmin, nv)));
    } else {
      const nv = v + (rng() * 2 - 1) * spread * (s.max - s.min);
      out[s.id] = Math.min(s.max, Math.max(s.min, nv));
    }
  }
  return out;
}

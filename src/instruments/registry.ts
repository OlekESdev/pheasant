import { bass808 } from './generators/bass808';
import { clap } from './generators/clap';
import { fx } from './generators/fx';
import { hat } from './generators/hat';
import { kick } from './generators/kick';
import { perc } from './generators/perc';
import { sampler } from './generators/sampler';
import { snare } from './generators/snare';
import { synth } from './generators/synth';
import type { GeneratorDef, GeneratorKind } from './types';

export const GENERATORS: Record<GeneratorKind, GeneratorDef> = { kick, snare, clap, hat, perc, bass808, fx, synth, sampler };

export const GENERATOR_KINDS = Object.keys(GENERATORS) as GeneratorKind[];

export function getGenerator(kind: GeneratorKind): GeneratorDef {
  return GENERATORS[kind];
}

/** Generatory renderujące gotowy bufor (perkusja, 808, FX). */
export const BUFFER_KINDS = GENERATOR_KINDS.filter((k) => GENERATORS[k].engine === 'buffer');

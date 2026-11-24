import { bass808 } from './generators/bass808';
import { clap } from './generators/clap';
import { fx } from './generators/fx';
import { hat } from './generators/hat';
import { kick } from './generators/kick';
import { perc } from './generators/perc';
import { snare } from './generators/snare';
import type { GeneratorDef, GeneratorKind } from './types';

export const GENERATORS: Record<GeneratorKind, GeneratorDef> = { kick, snare, clap, hat, perc, bass808, fx };

export const GENERATOR_KINDS = Object.keys(GENERATORS) as GeneratorKind[];

export function getGenerator(kind: GeneratorKind): GeneratorDef {
  return GENERATORS[kind];
}

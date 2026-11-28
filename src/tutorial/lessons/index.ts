import type { Lesson } from '../types';
import { FIRST_BEAT } from './firstBeat';
import { ARRANGE, FILES, LOOK, MELODY, SOUND, TOUR, VOICE } from './more';

/** Wszystkie lekcje Centrum nauki, w kolejności polecanej dla początkujących. */
export const LESSONS: readonly Lesson[] = [TOUR, FIRST_BEAT, SOUND, MELODY, ARRANGE, VOICE, LOOK, FILES];

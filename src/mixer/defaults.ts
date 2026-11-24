import type { GeneratorKind } from '../instruments/types';
import type { BusMix, ChannelMix, GroupId, MixerState } from '../project/types';

/** Grupa w mikserze dla rodzaju dźwięku (syntezator z tagiem „bass” trafia do 808/Bass). */
export function defaultGroup(kind: GeneratorKind, tags: readonly string[] = []): GroupId {
  switch (kind) {
    case 'kick':
    case 'snare':
    case 'clap':
    case 'hat':
    case 'perc':
      return 'drums';
    case 'bass808':
      return 'bass';
    case 'fx':
      return 'fx';
    case 'synth':
    case 'sampler':
      return tags.includes('bass') ? 'bass' : 'melody';
  }
}

const BASE: ChannelMix = { trim: 0, hpf: 20, low: 0, mid: 0, high: 0, comp: 0, sat: 0, reverb: 0, delay: 0, duck: 0 };

/** Rozsądne ustawienia startowe kanału, żeby miks od razu brzmiał czysto. */
export function defaultChannelMix(kind: GeneratorKind, group?: GroupId): ChannelMix {
  switch (kind) {
    case 'kick':
      return { ...BASE, comp: 0.15 };
    case 'snare':
      return { ...BASE, hpf: 120, comp: 0.15, reverb: 0.12 };
    case 'clap':
      return { ...BASE, hpf: 150, reverb: 0.15 };
    case 'hat':
      return { ...BASE, hpf: 300, reverb: 0.04 };
    case 'perc':
      return { ...BASE, hpf: 150, reverb: 0.1 };
    case 'bass808':
      return { ...BASE, duck: 0.35, sat: 0.1 };
    case 'fx':
      return { ...BASE, hpf: 150, reverb: 0.25, delay: 0.15 };
    case 'synth':
      return group === 'bass' ? { ...BASE, duck: 0.3 } : { ...BASE, hpf: 90, reverb: 0.2, delay: 0.05 };
    case 'sampler':
      return { ...BASE, hpf: 80, reverb: 0.1 };
  }
}

const BUS: BusMix = { volume: 0, pan: 0, mute: false, low: 0, mid: 0, high: 0, comp: 0 };

export function defaultMixer(): MixerState {
  return {
    groups: { drums: { ...BUS, volume: -4, comp: 0.15 }, bass: { ...BUS, volume: -4 }, melody: { ...BUS, volume: -5 }, fx: { ...BUS, volume: -6 } },
    master: { volume: -1, low: 0, mid: 0, high: 0, glue: 0.25, clip: 1 },
    fx: { reverbSize: 0.6, reverbDamp: 0.45, reverbReturn: -6, delayTime: '3/16', delayFeedback: 0.35, delayReturn: -8 },
  };
}

/** Zakresy wartości (do walidacji i pokręteł). */
export const CHANNEL_MIX_RANGES: Record<keyof ChannelMix, [number, number]> = {
  trim: [-24, 24],
  hpf: [20, 1000],
  low: [-12, 12],
  mid: [-12, 12],
  high: [-12, 12],
  comp: [0, 1],
  sat: [0, 1],
  reverb: [0, 1],
  delay: [0, 1],
  duck: [0, 1],
};

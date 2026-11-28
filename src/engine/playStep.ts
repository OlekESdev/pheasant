import { getGenerator } from '../instruments/registry';
import type { MixerGraph } from '../mixer/graph';
import { TICKS_PER_STEP, type ProjectDoc } from '../project/types';
import { stepDuration } from './scheduler';
import { eventsAt, type PlayMode } from './sequence';
import type { VoicePlayer } from './voices';

/**
 * Planuje wszystko, co zaczyna się na kroku `position`: uderzenia, nuty i ducking kicka.
 * Wspólne dla grania na żywo i eksportu. Zwraca liczbę zaplanowanych nut.
 */
export function scheduleStep(doc: ProjectDoc, mode: PlayMode, position: number, time: number, voices: VoicePlayer, mixer: MixerGraph | null): number {
  const dur = stepDuration(doc.bpm);
  const kickIds = new Set(doc.channels.filter((c) => c.kind === 'kick').map((c) => c.id));
  const events = eventsAt(doc, mode, position);
  for (const e of events) {
    const t = time + (e.offsetTicks / TICKS_PER_STEP) * dur;
    let gate: number | null = null;
    if (e.lengthTicks !== null) gate = (e.lengthTicks / TICKS_PER_STEP) * dur;
    else if (getGenerator(e.channel.kind).engine === 'synth') gate = dur;
    const loop = e.loopTicks ? (e.loopTicks / TICKS_PER_STEP) * dur : undefined;
    voices.playNote(e.channel, e.pitch, t, gate, e.velocity, e.slide, undefined, loop);
    if (kickIds.has(e.channel.id)) mixer?.duckAt(t, e.velocity, kickIds);
  }
  return events.length;
}


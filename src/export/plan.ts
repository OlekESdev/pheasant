import { advance, startState, stepDuration } from '../engine/scheduler';
import { loopLength, type PlayMode } from '../engine/sequence';
import type { GroupId, ProjectDoc } from '../project/types';

// Plan eksportu: kiedy dokładnie gra każdy krok i który fragment nagrania trafia do pliku.

export type ExportKind = 'song' | 'loop';

/** Krótka cisza przed startem (węzły zdążą się ustawić); potem jest wycinana. */
export const PRE_ROLL = 0.1;
/** Maksymalny ogon pogłosu i echa po końcu utworu. */
export const MAX_TAIL = 6;

export interface StepTime {
  position: number;
  time: number;
}

export interface ExportPlan {
  steps: StepTime[];
  /** Długość nagrania offline w sekundach. */
  renderSeconds: number;
  /** Początek fragmentu do pliku (s). */
  cutStart: number;
  /** Długość muzyczna (bez ogona) w sekundach. */
  musicSeconds: number;
  /** Czy dopuścić ogon (utwór), czy plik ma dokładnie długość pętli. */
  tail: boolean;
}

/**
 * Pętla jest grana dwa razy, a do pliku trafia drugi przebieg: pogłos i echo z końca
 * przechodzą na początek, więc plik zapętla się bez przeskoku.
 */
export function exportPlan(doc: ProjectDoc, mode: PlayMode, kind: ExportKind): ExportPlan {
  const len = loopLength(doc, mode);
  const dur = stepDuration(doc.bpm);
  const passes = kind === 'loop' ? 2 : 1;
  const total = len * passes;
  const until = PRE_ROLL + total * dur - dur / 2;
  const { events } = advance(startState(PRE_ROLL, doc.bpm), until, { bpm: doc.bpm, swing: doc.swing, length: len });
  const steps = events.map((e, i) => ({ position: e.position, time: e.time, i })).slice(0, total);
  const musicSeconds = len * dur;
  return {
    steps: steps.map(({ position, time }) => ({ position, time })),
    renderSeconds: PRE_ROLL + total * dur + (kind === 'song' ? MAX_TAIL : 0.05),
    cutStart: PRE_ROLL + (passes - 1) * musicSeconds,
    musicSeconds,
    tail: kind === 'song',
  };
}

/** Kopia projektu z dźwiękiem tylko jednej grupy (do stemów). Master bez kleju i clippera, żeby stemy sumowały się do miksu. */
export function stemDoc(doc: ProjectDoc, group: GroupId): ProjectDoc {
  const anySolo = doc.channels.some((c) => c.solo);
  return {
    ...doc,
    channels: doc.channels.map((c) => {
      const audible = anySolo ? c.solo : !c.mute;
      return { ...c, solo: false, mute: !(audible && c.group === group) };
    }),
    mixer: { ...doc.mixer, master: { ...doc.mixer.master, glue: 0, clip: 0 } },
  };
}

/** Grupy, w których coś gra (żeby nie zapisywać pustych stemów). */
export function audibleGroups(doc: ProjectDoc): GroupId[] {
  const anySolo = doc.channels.some((c) => c.solo);
  const out: GroupId[] = [];
  for (const c of doc.channels) {
    const audible = anySolo ? c.solo : !c.mute;
    if (audible && !doc.mixer.groups[c.group].mute && !out.includes(c.group)) out.push(c.group);
  }
  return out;
}

/** Ostatnia próbka głośniejsza niż próg (ok. −80 dB) — tam kończy się ogon. */
export function lastAudible(channels: readonly Float32Array[], from: number, threshold = 1e-4): number {
  let last = from;
  for (const ch of channels) {
    for (let i = ch.length - 1; i >= from; i--) {
      if (Math.abs(ch[i]!) > threshold) {
        last = Math.max(last, i + 1);
        break;
      }
    }
  }
  return last;
}

/** Bezpieczna nazwa pliku (bez znaków zabronionych w Windows). */
export function safeFileName(name: string, fallback = 'beat'): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 80);
  if (!cleaned || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(cleaned)) return fallback;
  return cleaned;
}

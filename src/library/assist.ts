import { addChannel, type Command } from '../project/commands';
import { newId } from '../project/ids';
import type { Channel, ProjectDoc } from '../project/types';
import { applyGroove, autoArrange, channelCategory, insertIdea } from './ideaCommands';
import { progressionsFor, PROGRESSIONS, type IdeaKind } from './ideas';
import { findPreset } from './presets';
import { TEMPLATES, type Template } from './templates';
import { t } from '../locale/lang';

// Asystent „co dalej”: patrzy na projekt i podpowiada następny krok. Każdy krok da się zrobić jednym kliknięciem.

export type TipId = 'groove' | 'bass' | 'chords' | 'melody' | 'arrange' | 'vocal' | 'export' | 'done';
export const TIP_ORDER: readonly TipId[] = ['groove', 'bass', 'chords', 'melody', 'arrange', 'vocal', 'export', 'done'];

const hasSteps = (doc: ProjectDoc, c: Channel) => doc.patterns.some((p) => (p.steps[c.id] ?? []).some((v) => v > 0));
const hasNotes = (doc: ProjectDoc, c: Channel) => doc.patterns.some((p) => (p.notes[c.id]?.length ?? 0) > 0);
const plays = (doc: ProjectDoc, c: Channel) => hasSteps(doc, c) || hasNotes(doc, c);

export interface ProjectFacts {
  kick: boolean;
  backbeat: boolean;
  bass: boolean;
  /** Ile dźwięków melodycznych (syntezator, sampler) coś gra. */
  melodic: number;
  bars: number;
  patterns: number;
  vocal: boolean;
}

export function projectFacts(doc: ProjectDoc): ProjectFacts {
  const playing = doc.channels.filter((c) => plays(doc, c));
  const lowSynth = (c: Channel) => c.kind === 'synth' && doc.patterns.some((p) => (p.notes[c.id] ?? []).length > 0 && (p.notes[c.id] ?? []).every((n) => n.pitch < 48));
  const end = doc.arrangement.clips.reduce((m, c) => Math.max(m, c.start + c.length), 0);
  return {
    kick: playing.some((c) => c.kind === 'kick'),
    backbeat: playing.some((c) => c.kind === 'snare' || c.kind === 'clap'),
    bass: playing.some((c) => c.kind === 'bass808' || lowSynth(c)),
    melodic: playing.filter((c) => (c.kind === 'synth' && !lowSynth(c)) || c.kind === 'sampler').length,
    bars: end / 16,
    patterns: doc.patterns.length,
    vocal: (doc.voice?.clips.length ?? 0) > 0,
  };
}

/** Pierwszy krok, którego jeszcze brakuje (z pominięciem tych, które użytkownik odłożył). */
export function nextTip(doc: ProjectDoc, exported: boolean, skipped: ReadonlySet<TipId> = new Set()): TipId {
  const f = projectFacts(doc);
  const need: Record<Exclude<TipId, 'done'>, boolean> = {
    groove: !f.kick || !f.backbeat,
    bass: !f.bass,
    chords: f.melodic === 0,
    melody: f.melodic === 1,
    arrange: f.bars < 16,
    vocal: !f.vocal,
    export: !exported,
  };
  for (const id of TIP_ORDER) if (id !== 'done' && need[id] && !skipped.has(id)) return id;
  return 'done';
}

/** Gotowy bit najbliższy tempu projektu — z niego bierzemy rytm i styl basu. */
export function closestTemplate(doc: ProjectDoc): Template {
  return [...TEMPLATES].sort((a, b) => Math.abs(a.bpm - doc.bpm) - Math.abs(b.bpm - doc.bpm) || Number(b.key.mode === doc.key.mode) - Number(a.key.mode === doc.key.mode))[0]!;
}

/** Progresja pasująca do trybu tonacji (zapamiętana, jeśli pasuje). */
export function progFor(doc: ProjectDoc, remembered: string | null): string {
  const ok = PROGRESSIONS.find((p) => p.id === remembered && p.mode === doc.key.mode);
  return (ok ?? progressionsFor(doc.key.mode)[0]!).id;
}

const NEW_SOUND: Record<IdeaKind, { preset: string; name: string }> = {
  bass: { preset: '808-trap-long', name: '808' },
  chords: { preset: 'syn-soul-keys', name: t('Klawisze', 'Keys') },
  melody: { preset: 'syn-bell', name: t('Melodia', 'Melody') },
};

/** Dodaje (w razie potrzeby) dźwięk i wstawia do niego gotową partię. Zwraca komendy do wykonania po kolei oraz id dźwięku. */
export function ideaSteps(doc: ProjectDoc, kind: IdeaKind, style: string, prog: string, long: boolean, target?: string | { preset: string; name: string }, octave?: number): { commands: Command[]; channelId: string } {
  const commands: Command[] = [];
  let channelId: string;
  if (typeof target === 'string') channelId = target;
  else {
    const free = (c: Channel) => !plays(doc, c);
    const existing = target ? undefined : kind === 'bass' ? doc.channels.find((c) => c.kind === 'bass808') : doc.channels.find((c) => c.kind === 'synth' && free(c));
    if (existing) channelId = existing.id;
    else {
      const want = target ?? NEW_SOUND[kind];
      const p = findPreset(want.preset) ?? findPreset(NEW_SOUND[kind].preset)!;
      channelId = newId('ch');
      commands.push(addChannel({ name: want.name, kind: p.kind, params: p.params, seed: p.seed, note: 24 + doc.key.root, tags: p.tags, ...(p.volume !== undefined ? { volume: p.volume } : {}) }, channelId));
    }
  }
  commands.push(insertIdea(channelId, kind, style, prog, long, octave));
  return { commands, channelId };
}

/** Komendy dla kroku asystenta „zrób to za mnie” (kroki bez komend — wokal, eksport — otwierają odpowiednie miejsce). */
export function tipCommands(doc: ProjectDoc, tip: TipId, prog: string): Command[] {
  const t = closestTemplate(doc);
  const bassStyle = t.parts.find((p) => p.kind === 'bass')?.style ?? 'trap';
  switch (tip) {
    case 'groove':
      return [applyGroove(t.rows)];
    case 'bass':
      return ideaSteps(doc, 'bass', bassStyle, prog, false).commands;
    case 'chords':
      return ideaSteps(doc, 'chords', 'long', prog, false).commands;
    case 'melody':
      return ideaSteps(doc, 'melody', doc.bpm >= 130 ? 'bells' : 'simple', prog, true, undefined, 5).commands;
    case 'arrange':
      return [autoArrange()];
    default:
      return [];
  }
}

export { channelCategory };

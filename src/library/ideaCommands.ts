import { makeChannel, type Command } from '../project/commands';
import { stepPattern } from '../project/defaultProject';
import { newId } from '../project/ids';
import { MAX_STEPS, type Channel, type Clip, type Note, type Pattern, type ProjectDoc } from '../project/types';
import { buildIdea, DEFAULT_OCTAVE, type IdeaKind, type IdeaNote } from './ideas';
import { findPreset, type SoundCategory } from './presets';
import { t } from '../locale/lang';

// Komendy „zrób to za mnie”: wstawienie gotowej melodii/akordów/basu, gotowego rytmu i ułożenie całego utworu.

type IdGen = (prefix: string) => string;

export const toNotes = (notes: IdeaNote[], id: IdGen = newId): Note[] => notes.map((n) => ({ id: id('n'), ...n }));

const isMelodic = (c: Channel) => c.kind === 'synth';
const isDrum = (c: Channel) => c.kind === 'kick' || c.kind === 'snare' || c.kind === 'clap' || c.kind === 'hat' || c.kind === 'perc';
const emptySteps = () => new Array<number>(MAX_STEPS).fill(0);
const clonePattern = (p: Pattern, id: string, name: string, ids: IdGen): Pattern => ({
  ...p,
  id,
  name,
  steps: Object.fromEntries(Object.entries(p.steps).map(([k, v]) => [k, [...v]])),
  notes: Object.fromEntries(Object.entries(p.notes).map(([k, v]) => [k, v.map((n) => ({ ...n, id: ids('n') }))])),
});

/** Nazwa drugiej połowy (takty 5–8) patternu. */
export const partBName = (name: string) => `${name} B`.slice(0, 40);

/**
 * Wstawia gotowy pomysł do wybranego dźwięku w bieżącym patternie (zastępuje jego nuty i kratki).
 * `long` = 8 taktów: druga połowa trafia do patternu „… B” (tworzonego w razie potrzeby) i — jeśli na playliście
 * jest tylko jeden klip — od razu za niego.
 */
export function insertIdea(channelId: string, kind: IdeaKind, styleId: string, progId: string, long: boolean, octave = DEFAULT_OCTAVE[kind], ids: IdGen = newId): Command {
  return {
    label: 'Gotowy pomysł',
    apply: (doc) => {
      const a = doc.patterns.find((p) => p.id === doc.activePatternId);
      if (!a || !doc.channels.some((c) => c.id === channelId)) return doc;
      const put = (p: Pattern, part: 'A' | 'B'): Pattern => ({
        ...p,
        length: 64,
        steps: { ...p.steps, [channelId]: emptySteps() },
        notes: { ...p.notes, [channelId]: toNotes(buildIdea(kind, styleId, progId, doc.key, part, octave), ids) },
      });
      const newA = put(a, 'A');
      let patterns = doc.patterns.map((p) => (p.id === a.id ? newA : p));
      let arrangement = doc.arrangement;
      if (long) {
        const name = partBName(a.name);
        const existing = patterns.find((p) => p.name === name && p.id !== a.id);
        if (existing) patterns = patterns.map((p) => (p.id === existing.id ? put(p, 'B') : p));
        else {
          const b = put(clonePattern(newA, ids('pat'), name, ids), 'B');
          const i = patterns.findIndex((p) => p.id === a.id);
          patterns = [...patterns.slice(0, i + 1), b, ...patterns.slice(i + 1)];
          const only = arrangement.clips.length === 1 ? arrangement.clips[0]! : null;
          if (only && only.patternId === a.id) {
            arrangement = { ...arrangement, clips: [...arrangement.clips, { id: ids('clip'), patternId: b.id, track: only.track, start: only.start + only.length, length: 64 }] };
          }
        }
      }
      return { ...doc, patterns, arrangement };
    },
  };
}

export interface GrooveRow {
  preset: string;
  name: string;
  bars: string[];
}

/** Kategoria biblioteki, do której pasuje dźwięk projektu (open hat = długi hi-hat). */
export function channelCategory(c: Channel): SoundCategory | null {
  if (c.kind === 'hat') return (c.params['decay'] ?? 0) > 0.2 ? 'openhat' : 'hat';
  if (c.kind === 'bass808') return '808';
  if (c.kind === 'kick' || c.kind === 'snare' || c.kind === 'clap' || c.kind === 'perc') return c.kind;
  return null;
}

/**
 * Gotowy rytm perkusji w bieżącym patternie: każdy rząd trafia do pierwszego dźwięku tej samej kategorii,
 * a brakujące dźwięki są dodawane. Pozostałe dźwięki perkusyjne zostają bez zmian.
 */
export function applyGroove(rows: readonly GrooveRow[], ids: IdGen = newId): Command {
  return {
    label: 'Gotowy rytm',
    apply: (doc) => {
      const a = doc.patterns.find((p) => p.id === doc.activePatternId);
      if (!a) return doc;
      let channels = doc.channels;
      const steps = { ...a.steps };
      const used = new Set<string>();
      let patterns = doc.patterns;
      for (const r of rows) {
        const preset = findPreset(r.preset);
        if (!preset) continue;
        let ch = channels.find((c) => !used.has(c.id) && channelCategory(c) === preset.category);
        if (!ch) {
          ch = makeChannel({ name: r.name, kind: preset.kind, params: preset.params, seed: preset.seed, tags: preset.tags, ...(preset.volume !== undefined ? { volume: preset.volume } : {}) }, channels.length, ids('ch'));
          channels = [...channels, ch];
          const id = ch.id;
          patterns = patterns.map((p) => ({ ...p, steps: { ...p.steps, [id]: emptySteps() }, notes: { ...p.notes, [id]: [] } }));
        }
        used.add(ch.id);
        steps[ch.id] = stepPattern(r.bars);
      }
      patterns = patterns.map((p) => (p.id === a.id ? { ...p, length: 64 as const, steps: { ...p.steps, ...steps } } : p));
      return { ...doc, channels, patterns };
    },
  };
}

const avgPitch = (n: readonly Note[]) => n.reduce((s, x) => s + x.pitch, 0) / Math.max(1, n.length);

export const INTRO_NAME = 'Intro';
export const VERSE_NAME = t('Zwrotka', 'Verse');

/**
 * Układa cały utwór z bieżącego patternu (refren): Intro (bez bębnów i basu) → refren → 2× zwrotka (bez głównej melodii,
 * miejsce na wokal) → refren → 2× zwrotka → refren → zakończenie. Poprzedni układ playlisty jest zastępowany (Ctrl+Z cofa).
 */
export function autoArrange(ids: IdGen = newId): Command {
  return {
    label: 'Ułożenie utworu',
    apply: (doc) => {
      const a = doc.patterns.find((p) => p.id === doc.activePatternId);
      if (!a) return doc;
      const b = doc.patterns.find((p) => p.name === partBName(a.name) && p.id !== a.id) ?? a;
      const melodic = doc.channels.filter((c) => isMelodic(c) && (a.notes[c.id]?.length ?? 0) > 0);
      const lead = melodic.length >= 2 ? [...melodic].sort((x, y) => avgPitch(a.notes[y.id]!) - avgPitch(a.notes[x.id]!))[0]! : null;
      const hasMelody = doc.channels.some((c) => !isDrum(c) && c.kind !== 'bass808' && ((a.notes[c.id]?.length ?? 0) > 0 || (a.steps[c.id] ?? []).some((v) => v > 0)));

      const derive = (name: string, edit: (p: Pattern) => Pattern): Pattern => {
        const old = doc.patterns.find((p) => p.name === name && p.id !== a.id && p.id !== b.id);
        return edit(clonePattern(a, old?.id ?? ids('pat'), name, ids));
      };
      const intro = derive(INTRO_NAME, (p) => {
        const steps = { ...p.steps };
        const notes = { ...p.notes };
        for (const c of doc.channels) {
          const drop = c.kind === 'bass808' || (isDrum(c) && (hasMelody || c.kind !== 'hat'));
          if (drop) {
            steps[c.id] = emptySteps();
            notes[c.id] = [];
          }
        }
        return { ...p, steps, notes };
      });
      const verse = derive(VERSE_NAME, (p) => {
        const steps = { ...p.steps };
        const notes = { ...p.notes };
        if (lead) notes[lead.id] = [];
        else {
          // bez osobnej melodii: zwrotka jest lżejsza — bez open hatów i przeszkadzajek
          for (const c of doc.channels) if (c.kind === 'perc' || channelCategory(c) === 'openhat') steps[c.id] = emptySteps();
        }
        return { ...p, steps, notes };
      });

      const keep = doc.patterns.filter((p) => p.id !== intro.id && p.id !== verse.id);
      const patterns = [...keep, intro, verse];
      const order: [Pattern, number][] = [[intro, 0], [a, 1], [b, 1], [verse, 2], [verse, 2], [a, 1], [b, 1], [verse, 2], [verse, 2], [a, 1], [b, 1], [intro, 0]];
      const clips: Clip[] = order.map(([p, track], i) => ({ id: ids('clip'), patternId: p.id, track, start: i * 64, length: 64 }));
      // klipy audio (np. producer tag) zostają na swoim miejscu, poniżej ułożonych patternów
      for (const c of doc.arrangement.clips) if (c.channelId) clips.push({ ...c, track: Math.max(3, c.track) });
      return { ...doc, patterns, arrangement: { ...doc.arrangement, tracks: Math.max(4, doc.arrangement.tracks), clips } };
    },
  };
}

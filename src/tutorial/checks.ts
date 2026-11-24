import type { Channel, Pattern, ProjectDoc } from '../project/types';

// Małe funkcje sprawdzające stan projektu (testowane osobno).

export function activePattern(doc: ProjectDoc): Pattern {
  return doc.patterns.find((p) => p.id === doc.activePatternId) ?? doc.patterns[0]!;
}

/** Ile kratek jest włączonych w rzędzie kanału (w patternie albo w dowolnym patternie). */
export function stepsOn(doc: ProjectDoc, channelId: string, pattern: Pattern = activePattern(doc)): number {
  const steps = pattern.steps[channelId] ?? [];
  return steps.slice(0, pattern.length).filter((v) => v > 0).length;
}

export function maxStepsOn(doc: ProjectDoc, channelId: string): number {
  return Math.max(0, ...doc.patterns.map((p) => stepsOn(doc, channelId, p)));
}

export function notesOf(doc: ProjectDoc, channelId: string): number {
  return Math.max(0, ...doc.patterns.map((p) => p.notes[channelId]?.length ?? 0));
}

export function hasSlide(doc: ProjectDoc, channelId: string): boolean {
  return doc.patterns.some((p) => (p.notes[channelId] ?? []).some((n) => n.slide));
}

/** Kanały melodyczne dodane od początku kroku (syntezator albo sampler). */
export function newMelodic(doc: ProjectDoc, base: ProjectDoc): Channel[] {
  const old = new Set(base.channels.map((c) => c.id));
  return doc.channels.filter((c) => !old.has(c.id) && (c.kind === 'synth' || c.kind === 'sampler'));
}

/** Ostatnio dodany kanał melodyczny w projekcie. */
export function melodicChannel(doc: ProjectDoc): Channel | undefined {
  return [...doc.channels].reverse().find((c) => c.kind === 'synth' || c.kind === 'sampler');
}

export function channel(doc: ProjectDoc, id: string): Channel | undefined {
  return doc.channels.find((c) => c.id === id);
}

/** Czy dwa patterny różnią się choć jedną kratką lub nutą. */
export function patternsDiffer(a: Pattern, b: Pattern): boolean {
  for (const id of new Set([...Object.keys(a.steps), ...Object.keys(b.steps)])) {
    const sa = a.steps[id] ?? [];
    const sb = b.steps[id] ?? [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) if ((sa[i] ?? 0) > 0 !== (sb[i] ?? 0) > 0) return true;
  }
  for (const id of new Set([...Object.keys(a.notes), ...Object.keys(b.notes)])) {
    if ((a.notes[id]?.length ?? 0) !== (b.notes[id]?.length ?? 0)) return true;
  }
  return false;
}

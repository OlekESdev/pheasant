import { pl } from '../../locale/pl';
import { fold } from '../palette/search';

const TERMS = new Map(Object.entries(pl.glossary).map(([k, v]) => [fold(k), v]));

/** Wyjaśnienie dla tekstu elementu (np. „Kick”, „Hi-hat”, „Reverb”, „140 BPM”); null, gdy to nie termin. */
export function explain(text: string): { term: string; text: string } | null {
  const t = fold(text.trim()).replace(/\s+/g, ' ');
  if (!t || t.length > 24) return null;
  const direct = TERMS.get(t);
  if (direct) return { term: text.trim(), text: direct };
  // „808/Bass”, „Kick Trap Punch”, „140 BPM”: pierwsze lub ostatnie słowo
  const words = t.split(/[\s/]+/);
  for (const w of [words[0]!, words[words.length - 1]!]) {
    const hit = TERMS.get(w);
    if (hit) return { term: w, text: hit };
  }
  return null;
}

export function allTerms(): { term: string; text: string }[] {
  return Object.entries(pl.glossary)
    .map(([term, text]) => ({ term, text }))
    .sort((a, b) => a.term.localeCompare(b.term, 'pl'));
}

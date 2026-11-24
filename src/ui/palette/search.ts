/** Tekst do porównań: małe litery, bez polskich znaków. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export interface Entry {
  key: string;
  label: string;
  hint?: string;
  search: string;
  run: () => void;
}

/** Każde słowo zapytania musi wystąpić; wyżej trafienia na początku nazwy. */
export function filterEntries<T extends Pick<Entry, 'label' | 'search'>>(entries: readonly T[], query: string, limit = 30): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries.slice(0, limit);
  const scored: { e: T; score: number; i: number }[] = [];
  entries.forEach((e, i) => {
    const label = fold(e.label);
    const hay = `${label} ${fold(e.search)}`;
    if (!words.every((w) => hay.includes(w))) return;
    let score = 0;
    if (label.startsWith(words[0]!)) score += 3;
    if (label.includes(words[0]!)) score += 2;
    if (label.split(/\s+/).some((x) => x.startsWith(words[0]!))) score += 1;
    scored.push({ e, score, i });
  });
  return scored
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.e);
}

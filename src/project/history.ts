import type { Command } from './commands';
import type { ProjectDoc } from './types';

export const HISTORY_LIMIT = 200;
/** Jak długo (ms) kolejne zmiany z tym samym mergeKey łączą się w jeden krok cofania. */
export const MERGE_WINDOW_MS = 1500;

export interface History {
  past: ProjectDoc[];
  future: ProjectDoc[];
  lastMergeKey: string | null;
  lastTime: number;
}

export const emptyHistory = (): History => ({ past: [], future: [], lastMergeKey: null, lastTime: 0 });

export interface ExecuteResult {
  doc: ProjectDoc;
  history: History;
}

/** Wykonuje komendę i zapisuje poprzedni stan do historii (chyba że łączy się z poprzednią zmianą). */
export function execute(doc: ProjectDoc, history: History, cmd: Command, now = Date.now()): ExecuteResult {
  const next = cmd.apply(doc);
  if (next === doc) return { doc, history };
  const merge =
    cmd.mergeKey !== undefined &&
    cmd.mergeKey === history.lastMergeKey &&
    now - history.lastTime < MERGE_WINDOW_MS &&
    history.past.length > 0;
  const past = merge ? history.past : [...history.past, doc].slice(-HISTORY_LIMIT);
  return {
    doc: next,
    history: { past, future: [], lastMergeKey: cmd.mergeKey ?? null, lastTime: now },
  };
}

export function undo(doc: ProjectDoc, history: History): ExecuteResult {
  const prev = history.past[history.past.length - 1];
  if (!prev) return { doc, history };
  return {
    doc: prev,
    history: { past: history.past.slice(0, -1), future: [doc, ...history.future], lastMergeKey: null, lastTime: 0 },
  };
}

export function redo(doc: ProjectDoc, history: History): ExecuteResult {
  const next = history.future[0];
  if (!next) return { doc, history };
  return {
    doc: next,
    history: { past: [...history.past, doc], future: history.future.slice(1), lastMergeKey: null, lastTime: 0 },
  };
}

/** Kończy łączenie zmian (np. po puszczeniu pokrętła), żeby następne kręcenie było osobnym krokiem. */
export function sealHistory(history: History): History {
  return { ...history, lastMergeKey: null };
}

import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { panelHint } from '../../library/hints';
import { pl } from '../../locale/pl';
import { useProject } from '../../project/store';
import { useTutorial } from '../../tutorial/tutorial';

// Podpowiedź w rogu panelu: „co teraz zrobić”. Odhaczone pamiętamy; całość można wyłączyć w menu Pomoc.

const KEY = 'sb.hints';

interface HintsState {
  on: boolean;
  seen: string[];
}

function load(): HintsState {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Partial<HintsState>;
    return { on: raw.on !== false, seen: Array.isArray(raw.seen) ? raw.seen.filter((x): x is string => typeof x === 'string').slice(0, 200) : [] };
  } catch {
    return { on: true, seen: [] };
  }
}

export const useHints = create<HintsState>(() => load());

function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(useHints.getState()));
  } catch {
    // brak pamięci
  }
}

export function toggleHints(on?: boolean): void {
  useHints.setState((s) => ({ on: on ?? !s.on }));
  persist();
}

/** Włącza podpowiedzi od nowa (pokazuje też te już odhaczone). */
export function resetHints(): void {
  useHints.setState({ on: true, seen: [] });
  persist();
}

function markSeen(id: string): void {
  useHints.setState((s) => ({ seen: [...s.seen.filter((x) => x !== id), id] }));
  persist();
}

export function PanelHint({ panel }: { panel: string }) {
  const on = useHints((s) => s.on);
  const seen = useHints((s) => s.seen);
  const lesson = useTutorial((s) => s.active);
  const doc = useProject((s) => s.doc);
  const playing = useProject((s) => s.playing);
  const playMode = useProject((s) => s.playMode);
  const selectedChannelId = useProject((s) => s.selectedChannelId);
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState<string | null>(null);

  // Krótko po otwarciu panelu (żeby nie wyskakiwało w trakcie klikania).
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 1500);
    return () => clearTimeout(t);
  }, []);

  if (!on || lesson || !ready) return null;
  const hint = panelHint(panel, { doc, playing, playMode, selectedChannelId }, new Set(seen));
  if (!hint || hint.id === hidden) return null;
  return (
    <div className="panel-hint" role="note" key={hint.id}>
      <span className="panel-hint__icon" aria-hidden="true">
        💡
      </span>
      <p>{hint.text}</p>
      <div className="panel-hint__actions">
        <button type="button" className="button button--primary" title={pl.hints.okHint} onClick={() => markSeen(hint.id)}>
          {pl.hints.ok}
        </button>
        <button type="button" className="button button--ghost button--icon" title={pl.hints.later} aria-label={pl.hints.later} onClick={() => setHidden(hint.id)}>
          ×
        </button>
      </div>
    </div>
  );
}

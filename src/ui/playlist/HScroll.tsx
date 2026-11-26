import { useRef, type PointerEvent } from 'react';
import { pl } from '../../locale/pl';

// Poziomy suwak playlisty: przesuwanie w prawo/lewo, powiększanie i „pokaż cały utwór”.

interface Props {
  /** Lewa krawędź widoku i szerokość widoku (w krokach). */
  x0: number;
  visible: number;
  /** Długość utworu w krokach (koniec ostatniego klipu). */
  songEnd: number;
  onScroll: (x0: number) => void;
  onZoom: (factor: number) => void;
  onFit: () => void;
}

/** Długość, po której można przewijać: utwór + zapas na dopisanie dalszych części. */
export function scrollLength(songEnd: number, x0: number, visible: number): number {
  return Math.max(songEnd + 64, x0 + visible, visible * 1.5, 256);
}

export function HScroll({ x0, visible, songEnd, onScroll, onZoom, onFit }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startX0: number } | null>(null);
  const total = scrollLength(songEnd, x0, visible);
  const thumbW = Math.max(0.04, Math.min(1, visible / total));
  const left = Math.min(1 - thumbW, x0 / total);
  const max = Math.max(0, total - visible);

  const fromClientX = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    return ((clientX - r.left) / r.width) * total;
  };

  const onTrackDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // klik obok uchwytu: przeskocz tam (środek widoku w miejscu kliknięcia)
    onScroll(Math.max(0, Math.min(max, fromClientX(e.clientX) - visible / 2)));
  };

  const onThumbDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startX0: x0 };
  };
  const onThumbMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const w = trackRef.current!.getBoundingClientRect().width;
    onScroll(Math.max(0, Math.min(max, d.startX0 + ((e.clientX - d.startX) / w) * total)));
  };
  const onThumbUp = () => {
    drag.current = null;
  };

  const step = Math.max(1, visible * 0.25);
  return (
    <div className="hscroll">
      <button type="button" className="button button--icon button--ghost" title={pl.playlist.scrollLeft} aria-label={pl.playlist.scrollLeft} disabled={x0 <= 0} onClick={() => onScroll(Math.max(0, x0 - step))}>
        ◀
      </button>
      <div
        ref={trackRef}
        className="hscroll__track"
        role="scrollbar"
        aria-orientation="horizontal"
        aria-label={pl.playlist.scrollbar}
        aria-valuemin={0}
        aria-valuemax={Math.round(max)}
        aria-valuenow={Math.round(x0)}
        title={pl.playlist.scrollbarHint}
        onPointerDown={onTrackDown}
      >
        {songEnd > 0 && <span className="hscroll__song" style={{ width: `${Math.min(100, (songEnd / total) * 100)}%` }} />}
        <div
          className="hscroll__thumb"
          style={{ left: `${left * 100}%`, width: `${thumbW * 100}%` }}
          onPointerDown={onThumbDown}
          onPointerMove={onThumbMove}
          onPointerUp={onThumbUp}
          onPointerCancel={onThumbUp}
        />
      </div>
      <button type="button" className="button button--icon button--ghost" title={pl.playlist.scrollRight} aria-label={pl.playlist.scrollRight} onClick={() => onScroll(Math.min(max, x0 + step))}>
        ▶
      </button>
      <span className="hscroll__sep" />
      <button type="button" className="button button--icon button--ghost" title={pl.playlist.zoomOut} aria-label={pl.playlist.zoomOut} onClick={() => onZoom(1 / 1.4)}>
        −
      </button>
      <button type="button" className="button button--icon button--ghost" title={pl.playlist.zoomIn} aria-label={pl.playlist.zoomIn} onClick={() => onZoom(1.4)}>
        +
      </button>
      <button type="button" className="button button--ghost" title={pl.playlist.fitHint} disabled={songEnd <= 0} onClick={onFit}>
        {pl.playlist.fit}
      </button>
    </div>
  );
}

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { pl } from '../../locale/pl';
import { useProject } from '../../project/store';
import { deleteClip, moveClip, setFades, splitClip, trimEnd, trimStart } from '../../voice/commands';
import { playhead, record, startPlayback, stop, takeData, useStudio, voiceOf } from '../../voice/studio';
import type { VoiceClip } from '../../voice/types';
import { computePeaks, hitTest, rangePeak, RULER, timeToX, xToTime, zoomAt, type Hit, type Peaks, type View } from './waveGeometry';

const peaksCache = new WeakMap<Float32Array, Peaks>();
const peaksOf = (x: Float32Array) => {
  let p = peaksCache.get(x);
  if (!p) {
    p = computePeaks(x);
    peaksCache.set(x, p);
  }
  return p;
};

function cssVar(el: HTMLElement, name: string, fallback: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

const CURSORS: Record<Hit['kind'], string> = { trimStart: 'ew-resize', trimEnd: 'ew-resize', fadeIn: 'col-resize', fadeOut: 'col-resize', body: 'grab', empty: 'text' };

export function splitSelected(): void {
  const { selected, cursor } = useStudio.getState();
  const clips = voiceOf(useProject.getState().doc).clips;
  const target = clips.find((c) => c.id === selected && cursor > c.start && cursor < c.start + c.duration) ?? clips.find((c) => cursor > c.start && cursor < c.start + c.duration);
  if (target) useProject.getState().dispatch(splitClip(target.id, cursor));
}

export function deleteSelected(): void {
  const { selected } = useStudio.getState();
  if (selected) useProject.getState().dispatch(deleteClip(selected));
}

export function Waveform() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const voice = useProject((s) => voiceOf(s.doc));
  const bpm = useProject((s) => s.doc.bpm);
  const { selected, cursor, takesVersion, playing, recording } = useStudio();
  const [view, setView] = useState<View>({ zoom: 60, scroll: 0 });
  const [size, setSize] = useState({ w: 600, h: 170 });
  const [hover, setHover] = useState<Hit['kind']>('empty');
  const drag = useRef<{ hit: Hit; x0: number; t0: number; moved: boolean; clip: VoiceClip } | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(100, el.clientWidth), h: Math.max(90, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // rysowanie (statyczne + głowica co klatkę w trakcie grania)
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(size.w * dpr);
    cv.height = Math.round(size.h * dpr);
    const g = cv.getContext('2d');
    if (!g) return;
    const col = {
      bg: cssVar(cv, '--c-voice-wave-bg', '#111'),
      grid: cssVar(cv, '--c-voice-grid', '#2a2a2a'),
      text: cssVar(cv, '--s-text-muted', '#888'),
      clip: cssVar(cv, '--c-voice-clip-bg', '#223'),
      clipSel: cssVar(cv, '--c-voice-clip-selected', '#335'),
      wave: cssVar(cv, '--c-voice-wave', '#7af'),
      fade: cssVar(cv, '--c-voice-fade', 'rgba(255,255,255,0.35)'),
      cursor: cssVar(cv, '--c-voice-cursor', '#fff'),
      head: cssVar(cv, '--c-voice-playhead', '#f55'),
    };
    let raf = 0;
    const draw = () => {
      const { w, h } = size;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.fillStyle = col.bg;
      g.fillRect(0, 0, w, h);
      // takty
      const bar = 240 / bpm;
      const first = Math.floor(view.scroll / bar);
      const everyN = Math.max(1, Math.ceil(40 / (bar * view.zoom)));
      g.font = '10px system-ui, sans-serif';
      for (let b = first; ; b++) {
        const x = timeToX(b * bar, view);
        if (x > w) break;
        if (b % everyN !== 0) continue;
        g.fillStyle = col.grid;
        g.fillRect(Math.round(x), RULER, 1, h - RULER);
        g.fillStyle = col.text;
        g.fillText(String(b + 1), x + 3, 12);
      }
      // klipy
      const top = RULER + 2;
      const lane = h - top - 4;
      const mid = top + lane / 2;
      for (const c of voice.clips) {
        const x0 = timeToX(c.start, view);
        const x1 = timeToX(c.start + c.duration, view);
        if (x1 < 0 || x0 > w) continue;
        g.fillStyle = c.id === selected ? col.clipSel : col.clip;
        g.beginPath();
        g.roundRect(x0, top, Math.max(2, x1 - x0), lane, 4);
        g.fill();
        const data = takeData.get(c.takeId);
        const take = voice.takes.find((t) => t.id === c.takeId);
        if (data && take) {
          const rate = data.length / (take.length / take.sampleRate) || take.sampleRate;
          const p = peaksOf(data);
          const amp = 10 ** (c.gain / 20);
          g.fillStyle = col.wave;
          const a = Math.max(0, Math.floor(x0));
          const b = Math.min(w, Math.ceil(x1));
          for (let px = a; px < b; px++) {
            const t0 = xToTime(px, view) - c.start;
            const t1 = xToTime(px + 1, view) - c.start;
            let env = amp;
            if (t0 < c.fadeIn) env *= Math.max(0, t0 / c.fadeIn);
            if (c.duration - t0 < c.fadeOut) env *= Math.max(0, (c.duration - t0) / c.fadeOut);
            const [lo, hi] = rangePeak(data, p, (c.offset + t0) * rate, (c.offset + t1) * rate);
            const y0 = mid - Math.min(1, hi * env) * (lane / 2 - 2);
            const y1 = mid - Math.max(-1, lo * env) * (lane / 2 - 2);
            g.fillRect(px, y0, 1, Math.max(1, y1 - y0));
          }
        }
        // linie fade i uchwyty
        const fi = timeToX(c.start + c.fadeIn, view);
        const fo = timeToX(c.start + c.duration - c.fadeOut, view);
        g.strokeStyle = col.fade;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x0, top + lane);
        g.lineTo(fi, top);
        g.moveTo(fo, top);
        g.lineTo(x1, top + lane);
        g.stroke();
        g.fillStyle = col.fade;
        for (const hx of [fi, fo]) {
          g.beginPath();
          g.arc(hx, top + 5, 4, 0, Math.PI * 2);
          g.fill();
        }
      }
      // kursor
      const cx = timeToX(cursor, view);
      g.fillStyle = col.cursor;
      g.fillRect(Math.round(cx), RULER, 1, h - RULER);
      g.beginPath();
      g.moveTo(cx - 5, RULER - 6);
      g.lineTo(cx + 5, RULER - 6);
      g.lineTo(cx, RULER);
      g.fill();
      if (playing || recording) {
        const ph = playhead();
        const px = timeToX(ph, view);
        g.fillStyle = col.head;
        g.fillRect(Math.round(px), 0, 2, h);
        if (px > w - 20 || px < 0) setView((v) => ({ ...v, scroll: Math.max(0, ph - 20 / v.zoom) }));
        raf = requestAnimationFrame(draw);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [size, view, voice, selected, cursor, takesVersion, playing, recording, bpm]);

  const local = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.focus();
    const { x, y } = local(e);
    const hit = hitTest(voice.clips, x, y, view);
    const t = xToTime(x, view);
    if (hit.kind === 'empty') {
      useStudio.setState({ cursor: Math.max(0, t), selected: null });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    useStudio.setState({ selected: hit.clip.id });
    drag.current = { hit, x0: x, t0: t, moved: false, clip: hit.clip };
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = local(e);
    const d = drag.current;
    if (!d) {
      setHover(hitTest(voice.clips, x, y, view).kind);
      return;
    }
    if (!d.moved && Math.abs(x - d.x0) < 3) return;
    d.moved = true;
    const t = Math.max(0, xToTime(x, view));
    const dispatch = useProject.getState().dispatch;
    const c = d.clip;
    if (d.hit.kind === 'body') dispatch(moveClip(c.id, c.start + (t - d.t0)));
    else if (d.hit.kind === 'trimStart') dispatch(trimStart(c.id, t));
    else if (d.hit.kind === 'trimEnd') dispatch(trimEnd(c.id, t));
    else if (d.hit.kind === 'fadeIn') dispatch(setFades(c.id, t - c.start, null));
    else if (d.hit.kind === 'fadeOut') dispatch(setFades(c.id, null, c.start + c.duration - t));
  };

  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) useStudio.setState({ cursor: Math.max(0, xToTime(local(e).x, view)) });
    useProject.getState().sealHistory();
  };

  const onWheel = (e: WheelEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (e.ctrlKey) setView((v) => zoomAt(v, e.clientX - r.left, e.deltaY < 0 ? 1.25 : 0.8));
    else setView((v) => ({ ...v, scroll: Math.max(0, v.scroll + (e.deltaY + e.deltaX) / v.zoom) }));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    let handled = true;
    if (k === 'r') void (useStudio.getState().recording ? stop() : record());
    else if (k === 's') splitSelected();
    else if (k === 'delete' || k === 'backspace') deleteSelected();
    else if (k === ' ') void (useStudio.getState().playing || useStudio.getState().recording ? stop() : startPlayback());
    else if (k === 'home') {
      useStudio.setState({ cursor: 0 });
      setView((v) => ({ ...v, scroll: 0 }));
    } else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div ref={hostRef} className="voice__wave" title={pl.voice.waveHint}>
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label={pl.voice.waveHint}
        style={{ width: size.w, height: size.h, cursor: drag.current ? 'grabbing' : CURSORS[hover] }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
      />
      <div className="voice__zoom">
        <button type="button" className="button button--icon button--ghost" title={pl.voice.zoomOut} onClick={() => setView((v) => zoomAt(v, size.w / 2, 0.66))}>
          −
        </button>
        <button type="button" className="button button--icon button--ghost" title={pl.voice.zoomIn} onClick={() => setView((v) => zoomAt(v, size.w / 2, 1.5))}>
          +
        </button>
      </div>
      {voice.clips.length === 0 && !recording && <div className="voice__empty">{pl.voice.empty}</div>}
    </div>
  );
}

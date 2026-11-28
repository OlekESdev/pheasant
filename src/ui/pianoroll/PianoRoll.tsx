import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getEngine } from '../../engine/engine';
import { SLICE_ROOT } from '../../instruments/generators/sampler';
import { getGenerator } from '../../instruments/registry';
import { noteName, pl } from '../../locale/pl';
import { openIdeas } from '../ideas/ideasState';
import { addNotes, removeNotes, replaceNotes, setKey, updateNotes } from '../../project/commands';
import { newId } from '../../project/ids';
import { selectActivePattern, useProject, type PianoTool } from '../../project/store';
import { CHORD_TYPES, chordPitches, floorTick, humanize, inScale, ROLL_OPTIONS, rollNotes, SNAP_OPTIONS, snapTick, snapToScale } from '../../project/theory';
import { TICKS_PER_STEP, type Channel, type Note } from '../../project/types';
import { token } from '../../theme/applyTheme';
import { useTheme } from '../../theme/themeStore';
import { hitNote, isBlackKey, notesInRect, pitchToY, tickToX, xToTick, yToPitch, type Viewport } from './geometry';

const KEYS_W = 58;
const RULER_H = 20;
const EMPTY: Note[] = [];

type Drag =
  | { kind: 'move'; startX: number; startY: number; origin: Note[]; key: string; moved: boolean }
  | { kind: 'resize'; startX: number; origin: Note[]; key: string }
  | { kind: 'roll'; fromTick: number; toTick: number; pitch: number }
  | { kind: 'select'; t1: number; p1: number; t2: number; p2: number }
  | { kind: 'pan'; startX: number; startY: number; x0: number; top: number };

function defaultCenter(ch: Channel | null): number {
  if (!ch) return 60;
  const gen = getGenerator(ch.kind);
  if (gen.engine === 'sampler') return ch.sample && ch.sample.slices.length > 1 ? SLICE_ROOT + 6 : 60;
  if (ch.kind === 'bass808') return 36;
  if (!gen.tonal) return 60;
  return 64;
}

/** Krótki odsłuch nuty przez kanał (np. przy stawianiu nuty). */
function audition(channelId: string, pitch: number, ms = 180) {
  const e = getEngine();
  if (!e) return;
  const id = e.noteOn(channelId, pitch, 0.85);
  if (id !== null) setTimeout(() => e.noteOff(id), ms);
}

export function PianoRoll() {
  const channel = useProject((s) => s.doc.channels.find((c) => c.id === s.selectedChannelId) ?? null);
  const channels = useProject((s) => s.doc.channels);
  const pattern = useProject(selectActivePattern);
  const key = useProject((s) => s.doc.key);
  const prefs = useProject((s) => s.piano);
  const setPiano = useProject((s) => s.setPiano);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const selectChannel = useProject((s) => s.selectChannel);
  const playing = useProject((s) => s.playing);
  const octave = useProject((s) => s.keyboardOctave);

  const notes = (channel && pattern.notes[channel.id]) || EMPTY;
  const gen = channel ? getGenerator(channel.kind) : null;
  const slices = channel?.sample?.slices.length ?? 0;
  const sliceMode = gen?.engine === 'sampler' && slices > 1;
  const lockActive = prefs.lock && !!gen?.tonal && !sliceMode;
  const totalTicks = pattern.length * TICKS_PER_STEP;

  const themeVersion = useTheme((t) => t.version);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 800, h: 300 });
  const [view, setView] = useState<Viewport>({ x0: 0, pxPerTick: 2, topPitch: 76, rowH: 14, keysW: KEYS_W, rulerH: RULER_H });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const drag = useRef<Drag | null>(null);
  const [, force] = useState(0);
  const redraw = () => force((n) => n + 1);

  // Rozmiar płótna = rozmiar panelu.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(200, el.clientWidth), h: Math.max(120, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Po zmianie dźwięku: wyśrodkuj na jego nutach albo na typowym zakresie; dopasuj szerokość do patternu.
  useEffect(() => {
    const ps = notes.map((n) => n.pitch);
    const center = ps.length ? Math.round((Math.min(...ps) + Math.max(...ps)) / 2) : defaultCenter(channel);
    setView((v) => {
      const rows = Math.floor((size.h - RULER_H) / v.rowH);
      const pxPerTick = Math.max(0.5, (size.w - KEYS_W - 8) / totalTicks);
      return { ...v, topPitch: Math.min(127, center + Math.floor(rows / 2)), x0: 0, pxPerTick };
    });
    setSelected(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel?.id, totalTicks, size.w]);

  const snapPitch = useCallback((p: number) => (lockActive ? snapToScale(p, key) : p), [lockActive, key]);

  // ---------- Rysowanie ----------
  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(size.w * dpr) || cv.height !== Math.round(size.h * dpr)) {
      cv.width = Math.round(size.w * dpr);
      cv.height = Math.round(size.h * dpr);
    }
    const g = cv.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // półprzezroczyste kolory (motyw Glass) nie mogą się nakładać klatka po klatce
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    const v = view;
    const W = size.w;
    const H = size.h;
    const col = (k: string, fb: string) => token(k) || fb;
    const bg = col('component.piano.bg', '#0e0f11');
    const rowBlack = col('component.piano.row-black', '#0a0b0d');
    const rowOut = col('component.piano.row-out', '#070809');
    const lineSub = col('component.piano.line-sub', '#16181c');
    const lineBeat = col('component.piano.line-beat', '#22252b');
    const lineBar = col('component.piano.line-bar', '#3a3e46');
    const textMuted = col('semantic.text.muted', '#5a5f69');
    const textSec = col('semantic.text.secondary', '#a7acb4');
    const chColor = col(`primitive.color.channel.${(channel?.color ?? 0) + 1}`, '#ff7a2f');

    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const pBottom = yToPitch(v, H);
    // Wiersze
    for (let p = v.topPitch; p >= pBottom - 1; p--) {
      const y = pitchToY(v, p);
      const out = lockActive && !inScale(p, key);
      const sliceRow = sliceMode && p >= SLICE_ROOT && p < SLICE_ROOT + slices;
      g.fillStyle = sliceMode ? (sliceRow ? (p % 2 ? rowBlack : bg) : rowOut) : out ? rowOut : isBlackKey(p) ? rowBlack : bg;
      g.fillRect(KEYS_W, y, W - KEYS_W, v.rowH);
      if (((p % 12) + 12) % 12 === 0 || (lockActive && ((p - key.root) % 12 + 12) % 12 === 0)) {
        g.fillStyle = lineSub;
        g.fillRect(KEYS_W, y + v.rowH - 1, W - KEYS_W, 1);
      }
    }
    // Pionowe linie siatki
    const t0 = Math.max(0, floorTick(xToTick(v, KEYS_W), prefs.snap));
    const t1 = xToTick(v, W);
    const subStep = prefs.snap * v.pxPerTick >= 6 ? prefs.snap : TICKS_PER_STEP;
    for (let t = Math.floor(t0 / subStep) * subStep; t <= t1; t += subStep) {
      const x = Math.round(tickToX(v, t)) + 0.5;
      g.fillStyle = t % (TICKS_PER_STEP * 16) === 0 ? lineBar : t % (TICKS_PER_STEP * 4) === 0 ? lineBeat : lineSub;
      g.fillRect(x, RULER_H, 1, H - RULER_H);
    }
    // Poza patternem
    const endX = tickToX(v, totalTicks);
    if (endX < W) {
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(Math.max(KEYS_W, endX), RULER_H, W - endX, H - RULER_H);
    }

    // Nuty
    for (const n of notes) {
      const x = tickToX(v, n.start);
      const w = Math.max(3, n.length * v.pxPerTick - 1);
      const y = pitchToY(v, n.pitch);
      if (x > W || x + w < KEYS_W || y > H || y + v.rowH < RULER_H) continue;
      g.globalAlpha = 0.45 + 0.55 * Math.min(1, n.velocity / 110);
      g.fillStyle = chColor;
      g.beginPath();
      g.roundRect(x + 0.5, y + 1, w, v.rowH - 2, 3);
      g.fill();
      g.globalAlpha = 1;
      if (selected.has(n.id)) {
        g.strokeStyle = textSec;
        g.lineWidth = 1.5;
        g.stroke();
      }
      if (n.slide) {
        g.strokeStyle = bg;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + 3, y + v.rowH - 3);
        g.lineTo(x + Math.min(12, w - 2), y + 3);
        g.stroke();
      }
      if (v.rowH >= 13 && w > 26) {
        g.fillStyle = bg;
        g.font = '10px system-ui, sans-serif';
        g.fillText(sliceMode ? String(n.pitch - SLICE_ROOT + 1) : noteName(n.pitch), x + (n.slide ? 14 : 4), y + v.rowH - 4);
      }
    }

    // Podgląd rolki / zaznaczenia
    const d = drag.current;
    if (d?.kind === 'roll') {
      const preview = rollNotes(d.fromTick, d.toTick, prefs.rollDiv, d.pitch, 100);
      g.fillStyle = chColor;
      g.globalAlpha = 0.5;
      for (const n of preview) g.fillRect(tickToX(v, n.start) + 0.5, pitchToY(v, n.pitch) + 2, Math.max(2, n.length * v.pxPerTick - 1), v.rowH - 4);
      g.globalAlpha = 1;
    } else if (d?.kind === 'select') {
      const xa = tickToX(v, Math.min(d.t1, d.t2));
      const xb = tickToX(v, Math.max(d.t1, d.t2));
      const ya = pitchToY(v, Math.max(d.p1, d.p2));
      const yb = pitchToY(v, Math.min(d.p1, d.p2)) + v.rowH;
      g.strokeStyle = textSec;
      g.setLineDash([4, 3]);
      g.strokeRect(xa + 0.5, ya + 0.5, xb - xa, yb - ya);
      g.setLineDash([]);
    }

    // Linia odtwarzania
    const ph = getEngine()?.playheadTicks() ?? -1;
    if (ph >= 0) {
      const x = Math.round(tickToX(v, ph)) + 0.5;
      if (x >= KEYS_W) {
        g.fillStyle = col('component.step.playhead', '#eceef1');
        g.fillRect(x, RULER_H, 1.5, H - RULER_H);
      }
    }

    // Linijka z numerami taktów
    g.fillStyle = col('semantic.bg.app', '#08090a');
    g.fillRect(0, 0, W, RULER_H);
    g.font = '11px system-ui, sans-serif';
    for (let bar = 0; bar * 192 <= t1; bar++) {
      const x = tickToX(v, bar * 192);
      if (x < KEYS_W - 1) continue;
      g.fillStyle = bar * 192 < totalTicks ? textSec : textMuted;
      g.fillText(String(bar + 1), x + 4, 14);
      g.fillStyle = lineBar;
      g.fillRect(Math.round(x), 4, 1, RULER_H - 4);
    }

    // Klawiatura po lewej
    for (let p = v.topPitch; p >= pBottom - 1; p--) {
      const y = pitchToY(v, p);
      const black = isBlackKey(p);
      const out = lockActive && !inScale(p, key);
      g.fillStyle = black ? col('component.piano.key-black', '#1a1b1f') : col('component.piano.key-white', '#cdd0d5');
      if (out) g.globalAlpha = 0.35;
      g.fillRect(0, y, KEYS_W - 1, v.rowH - 1);
      g.globalAlpha = 1;
      const label = sliceMode
        ? p >= SLICE_ROOT && p < SLICE_ROOT + slices
          ? pl.piano.slice(p - SLICE_ROOT + 1)
          : ''
        : ((p % 12) + 12) % 12 === 0 || v.rowH >= 16 ? noteName(p) : '';
      if (label && v.rowH >= 10) {
        g.fillStyle = black ? textSec : col('semantic.bg.app', '#08090a');
        g.font = '10px system-ui, sans-serif';
        g.fillText(label, 4, y + v.rowH - 3);
      }
    }
    g.fillStyle = col('semantic.bg.app', '#08090a');
    g.fillRect(0, 0, KEYS_W, RULER_H);
  }, [size, view, notes, selected, channel, lockActive, key, prefs.snap, prefs.rollDiv, totalTicks, sliceMode, slices, themeVersion]);

  useEffect(() => draw());

  // Płynna linia odtwarzania podczas grania.
  useEffect(() => {
    if (!playing) {
      redraw();
      return;
    }
    let raf = 0;
    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, draw]);

  // ---------- Obsługa myszy ----------
  const local = (e: React.PointerEvent | React.MouseEvent | React.WheelEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!channel) return;
    const { x, y } = local(e);
    try {
      canvasRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // np. syntetyczne zdarzenie bez aktywnego wskaźnika
    }
    canvasRef.current?.focus();
    if (e.button === 1) {
      drag.current = { kind: 'pan', startX: x, startY: y, x0: view.x0, top: view.topPitch };
      return;
    }
    if (e.button !== 0) return;
    if (y < RULER_H) return;
    if (x < KEYS_W) {
      audition(channel.id, yToPitch(view, y), 300);
      return;
    }
    const hit = hitNote(view, notes, x, y);
    const dragKey = `pr:${Date.now()}`;

    if (prefs.tool === 'slide') {
      if (hit) dispatch(updateNotes(channel.id, [{ ...hit.note, slide: !hit.note.slide }]));
      return;
    }
    if (hit) {
      let sel = selected;
      if (e.shiftKey) {
        sel = new Set(selected);
        if (sel.has(hit.note.id)) sel.delete(hit.note.id);
        else sel.add(hit.note.id);
      } else if (!selected.has(hit.note.id)) sel = new Set([hit.note.id]);
      setSelected(sel);
      const origin = notes.filter((n) => sel.has(n.id));
      if (hit.part === 'end') drag.current = { kind: 'resize', startX: x, origin, key: dragKey };
      else drag.current = { kind: 'move', startX: x, startY: y, origin, key: dragKey, moved: false };
      if (hit.part === 'body') audition(channel.id, hit.note.pitch);
      return;
    }
    if (e.shiftKey) {
      const t = xToTick(view, x);
      const p = yToPitch(view, y);
      drag.current = { kind: 'select', t1: t, p1: p, t2: t, p2: p };
      return;
    }
    const rawTick = xToTick(view, x);
    if (rawTick >= totalTicks) return;
    const pitch = snapPitch(yToPitch(view, y));
    if (prefs.tool === 'roll') {
      const t = floorTick(rawTick, prefs.rollDiv);
      drag.current = { kind: 'roll', fromTick: t, toTick: t + prefs.rollDiv * 4, pitch };
      redraw();
      return;
    }
    // Rysowanie: nuta albo cały akord; potem przeciąganie wydłuża.
    const start = floorTick(rawTick, prefs.snap);
    const pitches = chordPitches(pitch, prefs.chord, key, lockActive).filter((p) => p >= 0 && p <= 127);
    const created = pitches.map((p) => ({ id: newId('n'), pitch: p, start, length: prefs.noteLength, velocity: 100 }));
    dispatch(addNotes(channel.id, created, dragKey));
    setSelected(new Set(created.map((n) => n.id)));
    drag.current = { kind: 'resize', startX: x, origin: created, key: dragKey };
    for (const p of pitches) audition(channel.id, p);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    const { x, y } = local(e);
    const cv = canvasRef.current;
    if (!d) {
      if (cv && channel) {
        const hit = x > KEYS_W && y > RULER_H ? hitNote(view, notes, x, y) : null;
        cv.style.cursor = prefs.tool === 'slide' ? (hit ? 'pointer' : 'default') : hit ? (hit.part === 'end' ? 'ew-resize' : 'grab') : x > KEYS_W ? 'crosshair' : 'pointer';
      }
      return;
    }
    if (!channel) return;
    if (d.kind === 'pan') {
      setView((v) => ({
        ...v,
        x0: Math.max(0, d.x0 - (x - d.startX) / v.pxPerTick),
        topPitch: Math.max(20, Math.min(127, d.top + Math.round((y - d.startY) / v.rowH))),
      }));
      return;
    }
    if (d.kind === 'resize') {
      const deltaTicks = (x - d.startX) / view.pxPerTick;
      const updated = d.origin.map((n) => {
        const end = Math.max(n.start + Math.max(1, prefs.snap === 1 ? 1 : prefs.snap), snapTick(n.start + n.length + deltaTicks, prefs.snap));
        return { ...n, length: Math.min(totalTicks - n.start, end - n.start) };
      });
      dispatch(updateNotes(channel.id, updated, d.key));
      if (updated[0]) setPiano({ noteLength: updated[0].length });
      return;
    }
    if (d.kind === 'move') {
      const dt = Math.round((x - d.startX) / view.pxPerTick / prefs.snap) * prefs.snap;
      const dpRaw = Math.round((d.startY - y) / view.rowH);
      if (!d.moved && Math.abs(x - d.startX) < 3 && Math.abs(y - d.startY) < 3) return;
      d.moved = true;
      const minStart = Math.min(...d.origin.map((n) => n.start));
      const shift = Math.max(-minStart, Math.round(dt));
      const updated = d.origin.map((n) => {
        let p = n.pitch + dpRaw;
        if (lockActive) p = d.origin.length === 1 ? snapToScale(p, key) : p;
        return { ...n, start: Math.min(totalTicks - 1, n.start + shift), pitch: Math.max(0, Math.min(127, p)) };
      });
      const first = updated[0];
      const prevFirst = notes.find((n) => n.id === first?.id);
      if (first && prevFirst && first.pitch !== prevFirst.pitch) audition(channel.id, first.pitch, 120);
      dispatch(updateNotes(channel.id, updated, d.key));
      return;
    }
    if (d.kind === 'roll') {
      d.toTick = Math.max(0, Math.min(totalTicks, Math.round(xToTick(view, x) / prefs.rollDiv) * prefs.rollDiv));
      if (d.toTick === d.fromTick) d.toTick = d.fromTick + prefs.rollDiv;
      redraw();
      return;
    }
    if (d.kind === 'select') {
      d.t2 = xToTick(view, x);
      d.p2 = yToPitch(view, y);
      redraw();
    }
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !channel) return;
    if (d.kind === 'roll') {
      const created = rollNotes(d.fromTick, d.toTick, prefs.rollDiv, d.pitch, 100).filter((n) => n.start < totalTicks);
      dispatch(addNotes(channel.id, created));
      setSelected(new Set(created.map((n) => n.id)));
    } else if (d.kind === 'select') {
      setSelected(new Set(notesInRect(notes, d.t1, d.t2, d.p1, d.p2).map((n) => n.id)));
    }
    seal();
    redraw();
  };

  const onContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!channel) return;
    const { x, y } = local(e);
    const hit = hitNote(view, notes, x, y);
    if (hit) {
      const ids = selected.has(hit.note.id) ? [...selected] : [hit.note.id];
      dispatch(removeNotes(channel.id, ids));
      setSelected(new Set());
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const { x } = local(e);
    setView((v) => {
      if (e.ctrlKey) {
        const anchor = xToTick(v, x);
        const px = Math.max(0.3, Math.min(24, v.pxPerTick * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
        return { ...v, pxPerTick: px, x0: Math.max(0, anchor - (x - KEYS_W) / px) };
      }
      if (e.shiftKey) return { ...v, x0: Math.max(0, v.x0 + (e.deltaY / 2) / v.pxPerTick) };
      return { ...v, topPitch: Math.max(20, Math.min(127, v.topPitch + (e.deltaY < 0 ? 2 : -2))) };
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!channel) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selected.size) dispatch(removeNotes(channel.id, [...selected]));
      setSelected(new Set());
      e.preventDefault();
    } else if (e.key.toLowerCase() === 'a' && (e.ctrlKey || e.metaKey)) {
      setSelected(new Set(notes.map((n) => n.id)));
      e.preventDefault();
    }
  };

  const doHumanize = () => {
    if (!channel || notes.length === 0) return;
    const target = selected.size ? notes.filter((n) => selected.has(n.id)) : notes;
    const changed = humanize(target, Date.now() % 100000, totalTicks);
    dispatch(updateNotes(channel.id, changed));
  };

  const tools: { id: PianoTool; label: string; hint: string }[] = useMemo(
    () => [
      { id: 'draw', label: `✎ ${pl.piano.toolDraw}`, hint: pl.piano.toolDrawHint },
      { id: 'roll', label: `⋮ ${pl.piano.toolRoll}`, hint: pl.piano.toolRollHint },
      { id: 'slide', label: `↗ ${pl.piano.toolSlide}`, hint: pl.piano.toolSlideHint },
    ],
    [],
  );

  return (
    <div className="piano" style={channel ? { ['--ch-color' as string]: `var(--p-color-channel-${channel.color + 1})` } : undefined}>
      <div className="piano__toolbar">
        <label className="piano__field" title={pl.piano.channel}>
          <span className="piano__swatch" aria-hidden="true" />
          <select value={channel?.id ?? ''} onChange={(e) => selectChannel(e.currentTarget.value)} aria-label={pl.piano.channel}>
            {channels.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="segment" role="group">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.hint}
              className={`segment__item${prefs.tool === t.id ? ' is-active' : ''}`}
              aria-pressed={prefs.tool === t.id}
              onClick={() => setPiano({ tool: t.id })}
            >
              {t.label}
            </button>
          ))}
        </div>
        {prefs.tool === 'roll' ? (
          <label className="piano__field">
            <select value={prefs.rollDiv} onChange={(e) => setPiano({ rollDiv: Number(e.currentTarget.value) })} aria-label={pl.piano.toolRoll}>
              {ROLL_OPTIONS.map((o) => (
                <option key={o.id} value={o.ticks}>
                  {pl.piano.rollNames[o.id]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="piano__field" data-tour="chord" title={pl.piano.chordHint}>
            <span>{pl.piano.chord}</span>
            <select value={prefs.chord} onChange={(e) => setPiano({ chord: e.currentTarget.value as typeof prefs.chord })}>
              {CHORD_TYPES.map((c) => (
                <option key={c} value={c}>
                  {pl.piano.chordNames[c]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="piano__field" title={pl.piano.snapHint}>
          <span>{pl.piano.snap}</span>
          <select value={prefs.snap} onChange={(e) => setPiano({ snap: Number(e.currentTarget.value) })}>
            {SNAP_OPTIONS.map((o) => (
              <option key={o.id} value={o.ticks}>
                {pl.piano.snapNames[o.id]}
              </option>
            ))}
          </select>
        </label>
        <span className="piano__sep" />
        <label className="piano__field" data-tour="key" title={pl.piano.key}>
          <span>{pl.piano.key}</span>
          <select value={key.root} onChange={(e) => dispatch(setKey({ ...key, root: Number(e.currentTarget.value) }))} aria-label={pl.piano.key}>
            {pl.noteNames.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
          <select value={key.mode} onChange={(e) => dispatch(setKey({ ...key, mode: e.currentTarget.value as 'minor' | 'major' }))} aria-label={pl.piano.key}>
            <option value="minor">{pl.keyModes.minor}</option>
            <option value="major">{pl.keyModes.major}</option>
          </select>
        </label>
        <button
          type="button"
          className={`button${prefs.lock ? ' button--on' : ''}`}
          data-tour="scale-lock"
          title={pl.piano.lockHint}
          aria-pressed={prefs.lock}
          onClick={() => setPiano({ lock: !prefs.lock })}
        >
          {prefs.lock ? '🔒' : '🔓'} {pl.piano.lock}
        </button>
        <span className="piano__sep" />
        <button type="button" data-tour="piano-ideas" className="button button--primary" title={pl.ideas.buttonHint} onClick={() => openIdeas(channel?.kind === 'bass808' ? 'bass' : 'melody')}>
          {pl.ideas.button}
        </button>
        <button type="button" data-tour="humanize" className="button button--ghost" title={pl.piano.humanizeHint} disabled={!notes.length} onClick={doHumanize}>
          {pl.piano.humanize}
        </button>
        <button
          type="button"
          className="button button--ghost"
          title={pl.piano.clearHint}
          disabled={!notes.length}
          onClick={() => channel && dispatch(replaceNotes(channel.id, [], pl.piano.clear))}
        >
          {pl.piano.clear}
        </button>
        <span className="piano__kbd" title={pl.piano.keyboardHint}>
          ⌨ {pl.piano.keyboard}: C{octave}
        </span>
      </div>
      <div className="piano__canvas" ref={wrapRef}>
        {channel ? (
          <canvas
            ref={canvasRef}
            tabIndex={0}
            style={{ width: size.w, height: size.h }}
            aria-label={`${pl.panels.pianoRoll.title}: ${channel.name}`}
            title={pl.piano.selectionHint}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onContextMenu={onContextMenu}
            onWheel={onWheel}
            onKeyDown={onKeyDown}
          />
        ) : (
          <p className="piano__empty">{pl.piano.noChannel}</p>
        )}
      </div>
    </div>
  );
}

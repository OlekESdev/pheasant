import { useCallback, useEffect, useRef, useState } from "react";
import { HScroll } from "./HScroll";
import { brushChannel, importSoundFile, soundBrush, soundBuffer, soundSteps, wavePeaks } from "./audioClips";
import { pickFile } from "../file/dialogs";
import { getEngine } from "../../engine/engine";
import { laneValueAt, songLength } from "../../engine/sequence";
import { pl } from "../../locale/pl";
import {
  addClip,
  addLane,
  addTransition,
  removeClips,
  removeLane,
  setLanePoints,
  setLaneTarget,
  setTrackCount,
  updateClips,
  TRANSITION_KINDS,
  type TransitionKind,
} from "../../project/commands";
import { newId } from "../../project/ids";
import { useProject } from "../../project/store";
import {
  AUTO_PARAMS,
  MAX_TRACKS,
  MIN_TRACKS,
  type AutoLane,
  type AutoTarget,
  type Clip,
} from "../../project/types";
import { token } from "../../theme/applyTheme";
import { useTheme } from "../../theme/themeStore";
import {
  contentHeight,
  hitClip,
  hitPoint,
  LANE_H,
  laneValue,
  laneY,
  overlaps,
  POINT_R,
  rowAt,
  RULER_H,
  snapStep,
  stepToX,
  TRACK_H,
  xToStep,
  type PlView,
} from "./geometry";

type Drag =
  | { kind: "move"; clip: Clip; grabStep: number; key: string; moved: boolean }
  | { kind: "resize"; clip: Clip; key: string }
  | { kind: "point"; laneId: string; index: number; y0: number; key: string }
  | { kind: "pan"; startX: number; x0: number; startY: number; top: number };

const SNAPS = [
  { steps: 16, label: () => pl.playlist.snapBar },
  { steps: 4, label: () => pl.playlist.snapBeat },
  { steps: 1, label: () => pl.playlist.snapStep },
];

function targetKey(t: AutoTarget): string {
  return t.kind === "master" ? (t.param === "filter" ? "master|filter" : "master") : `${t.channelId}|${t.param}`;
}

function parseTarget(key: string): AutoTarget {
  if (key === "master") return { kind: "master", param: "volume" };
  if (key === "master|filter") return { kind: "master", param: "filter" };
  const [channelId = "", param = "volume"] = key.split("|");
  return {
    kind: "channel",
    channelId,
    param: (AUTO_PARAMS as readonly string[]).includes(param)
      ? (param as AutoTarget["param"])
      : "volume",
  };
}

export function Playlist() {
  const doc = useProject((s) => s.doc);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const setActivePattern = useProject((s) => s.setActivePattern);
  const showPanel = useProject((s) => s.showPanel);
  const playing = useProject((s) => s.playing);
  const playMode = useProject((s) => s.playMode);
  const setPlayMode = useProject((s) => s.setPlayMode);
  const selectedChannelId = useProject((s) => s.selectedChannelId);
  const selectChannel = useProject((s) => s.selectChannel);

  const { clips, lanes, tracks } = doc.arrangement;
  const [brush, setBrush] = useState(doc.activePatternId);
  const [snap, setSnap] = useState(16);
  const [selectedClip, setSelectedClip] = useState<string | null>(null);
  const brushPattern =
    doc.patterns.find((p) => p.id === brush) ??
    doc.patterns.find((p) => p.id === doc.activePatternId)!;
  const brushSoundId = brushChannel(brush);
  const brushSound = brushSoundId ? doc.channels.find((c) => c.id === brushSoundId) ?? null : null;
  const [message, setMessage] = useState<string | null>(null);
  const brushValue = brushSound ? soundBrush(brushSound.id) : brushPattern.id;

  // Pędzel podąża za patternem wybranym w step sequencerze.
  useEffect(() => setBrush(doc.activePatternId), [doc.activePatternId]);

  const themeVersion = useTheme((t) => t.version);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 800, h: 300 });
  const [view, setView] = useState<PlView>({ x0: 0, pxPerStep: 6, top: 0 });
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setSize({
        w: Math.max(200, el.clientWidth),
        h: Math.max(120, el.clientHeight),
      }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const songEnd = clips.reduce((m, c) => Math.max(m, c.start + c.length), 0);
  const maxTop = Math.max(
    0,
    contentHeight(tracks, lanes.length) - (size.h - RULER_H),
  );
  useEffect(() => {
    if (view.top > maxTop) setView((v) => ({ ...v, top: maxTop }));
  }, [maxTop, view.top]);

  const patternIndex = useCallback(
    (id: string) =>
      Math.max(
        0,
        doc.patterns.findIndex((p) => p.id === id),
      ),
    [doc.patterns],
  );

  // ---------- Rysowanie ----------
  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    if (
      cv.width !== Math.round(size.w * dpr) ||
      cv.height !== Math.round(size.h * dpr)
    ) {
      cv.width = Math.round(size.w * dpr);
      cv.height = Math.round(size.h * dpr);
    }
    const g = cv.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // półprzezroczyste kolory (motyw Glass) nie mogą się nakładać klatka po klatce
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    const v = view;
    const W = size.w;
    const H = size.h;
    const col = (k: string, fb: string) => token(k) || fb;
    const bg = col("component.piano.bg", "#0e0f11");
    const rowAlt = col("component.piano.row-black", "#0a0b0d");
    const lineSub = col("component.piano.line-sub", "#16181c");
    const lineBeat = col("component.piano.line-beat", "#22252b");
    const lineBar = col("component.piano.line-bar", "#3a3e46");
    const textMuted = col("semantic.text.muted", "#5a5f69");
    const textSec = col("semantic.text.secondary", "#a7acb4");
    const textPri = col("semantic.text.primary", "#eceef1");
    const appBg = col("semantic.bg.app", "#08090a");
    const accent = col("semantic.accent.base", "#ff7a2f");
    const end = songLength(doc);

    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Tło wierszy
    for (let t = 0; t < tracks; t++) {
      const y = RULER_H + t * TRACK_H - v.top;
      if (y > H || y + TRACK_H < RULER_H) continue;
      g.fillStyle = t % 2 ? rowAlt : bg;
      g.fillRect(0, y, W, TRACK_H);
    }
    const lanesY = RULER_H + tracks * TRACK_H - v.top;
    for (let i = 0; i < lanes.length; i++) {
      const y = lanesY + i * LANE_H;
      g.fillStyle = appBg;
      g.fillRect(0, y, W, LANE_H);
      g.fillStyle = lineBeat;
      g.fillRect(0, y, W, 1);
    }

    // Siatka
    const s0 = Math.max(0, Math.floor(xToStep(v, 0)));
    const s1 = xToStep(v, W);
    const sub = v.pxPerStep >= 5 ? 1 : v.pxPerStep * 4 >= 5 ? 4 : 16;
    for (let s = Math.floor(s0 / sub) * sub; s <= s1; s += sub) {
      const x = Math.round(stepToX(v, s)) + 0.5;
      g.fillStyle = s % 16 === 0 ? lineBar : s % 4 === 0 ? lineBeat : lineSub;
      g.fillRect(x, RULER_H, 1, H - RULER_H);
    }

    // Klipy
    g.font = "11px system-ui, sans-serif";
    for (const c of clips) {
      const y = RULER_H + c.track * TRACK_H - v.top;
      const x = stepToX(v, c.start);
      const w = c.length * v.pxPerStep;
      if (y > H || y + TRACK_H < RULER_H || x > W || x + w < 0) continue;
      const sound = c.channelId ? doc.channels.find((ch) => ch.id === c.channelId) : undefined;
      if (c.channelId) {
        // klip audio: fala dźwięku + nazwa
        const color = col(`primitive.color.channel.${((sound?.color ?? 0) % 8) + 1}`, accent);
        g.fillStyle = color;
        g.globalAlpha = 0.22;
        g.beginPath();
        g.roundRect(x + 1, y + 2, Math.max(2, w - 2), TRACK_H - 4, 6);
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = c.id === selectedClip ? textPri : color;
        g.lineWidth = c.id === selectedClip ? 2 : 1;
        g.setLineDash([4, 2]);
        g.stroke();
        g.setLineDash([]);
        const buf = sound ? soundBuffer(sound) : null;
        if (buf && w > 6) {
          const peaks = wavePeaks(buf);
          const sec = c.length * (15 / doc.bpm);
          const mid = y + TRACK_H / 2 + 4;
          const amp = (TRACK_H - 18) / 2;
          g.fillStyle = color;
          const x0 = Math.max(0, Math.floor(x + 2));
          const x1 = Math.min(W, Math.ceil(x + w - 2));
          for (let px = x0; px < x1; px++) {
            const t = ((px - x) / w) * sec;
            if (t > buf.duration) break;
            const v = peaks[Math.min(peaks.length - 1, Math.floor((t / buf.duration) * peaks.length))] ?? 0;
            g.fillRect(px, mid - v * amp, 1, Math.max(1, v * amp * 2));
          }
        }
        if (w > 30) {
          g.save();
          g.beginPath();
          g.rect(x, y, w - 4, TRACK_H);
          g.clip();
          g.fillStyle = textPri;
          g.fillText(`🔊 ${sound?.name ?? "?"}`, x + 6, y + 13);
          g.restore();
        }
        continue;
      }
      const pattern = doc.patterns.find((p) => p.id === c.patternId);
      const color = col(
        `primitive.color.channel.${(patternIndex(c.patternId) % 8) + 1}`,
        accent,
      );
      g.fillStyle = color;
      g.globalAlpha = 0.28;
      g.beginPath();
      g.roundRect(x + 1, y + 2, Math.max(2, w - 2), TRACK_H - 4, 4);
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = c.id === selectedClip ? textPri : color;
      g.lineWidth = c.id === selectedClip ? 2 : 1;
      g.stroke();
      // granice powtórzeń patternu w długim klipie
      if (pattern && pattern.length < c.length) {
        g.fillStyle = color;
        g.globalAlpha = 0.5;
        for (let r = pattern.length; r < c.length; r += pattern.length)
          g.fillRect(
            Math.round(stepToX(v, c.start + r)),
            y + 6,
            1,
            TRACK_H - 12,
          );
        g.globalAlpha = 1;
      }
      // mini podgląd uderzeń
      if (pattern && w > 24) {
        g.fillStyle = color;
        const rows = doc.channels.slice(0, 8);
        const rh = (TRACK_H - 18) / Math.max(1, rows.length);
        for (let ri = 0; ri < rows.length; ri++) {
          const steps = pattern.steps[rows[ri]!.id];
          if (!steps) continue;
          for (let s = 0; s < c.length; s++) {
            if ((steps[s % pattern.length] ?? 0) <= 0) continue;
            const sx = stepToX(v, c.start + s);
            if (sx < 0 || sx > W) continue;
            g.fillRect(
              sx + 1,
              y + 14 + ri * rh,
              Math.max(1, v.pxPerStep - 1),
              Math.max(1, rh - 0.5),
            );
          }
        }
      }
      if (w > 30) {
        g.save();
        g.beginPath();
        g.rect(x, y, w - 4, TRACK_H);
        g.clip();
        g.fillStyle = textPri;
        g.fillText(pattern?.name ?? "?", x + 6, y + 13);
        g.restore();
      }
    }

    // Linie automatyzacji
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i]!;
      const y = lanesY + i * LANE_H;
      if (y > H || y + LANE_H < RULER_H) continue;
      const pts = lane.points;
      g.strokeStyle = accent;
      g.lineWidth = 1.5;
      g.beginPath();
      if (pts.length === 0) {
        g.setLineDash([3, 4]);
        g.strokeStyle = textMuted;
        g.moveTo(0, y + LANE_H / 2);
        g.lineTo(W, y + LANE_H / 2);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = textMuted;
        g.fillText(pl.playlist.laneHint, 8, y + LANE_H / 2 - 6);
        continue;
      }
      g.moveTo(Math.min(0, stepToX(v, pts[0]!.step)), y + laneY(pts[0]!.value));
      for (const p of pts) g.lineTo(stepToX(v, p.step), y + laneY(p.value));
      g.lineTo(W, y + laneY(pts[pts.length - 1]!.value));
      g.stroke();
      g.globalAlpha = 0.12;
      g.lineTo(W, y + LANE_H);
      g.lineTo(Math.min(0, stepToX(v, pts[0]!.step)), y + LANE_H);
      g.closePath();
      g.fillStyle = accent;
      g.fill();
      g.globalAlpha = 1;
      for (const p of pts) {
        const px = stepToX(v, p.step);
        if (px < -POINT_R || px > W + POINT_R) continue;
        g.beginPath();
        g.arc(px, y + laneY(p.value), POINT_R - 1, 0, Math.PI * 2);
        g.fillStyle = bg;
        g.fill();
        g.strokeStyle = accent;
        g.stroke();
      }
    }

    // Koniec utworu
    const endX = stepToX(v, end);
    if (endX < W) {
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(
        Math.max(0, endX),
        RULER_H,
        W - endX,
        Math.min(H, lanesY) - RULER_H,
      );
    }

    // Linia odtwarzania
    const pos = getEngine()?.songPosition() ?? -1;
    if (pos >= 0) {
      const x = Math.round(stepToX(v, pos)) + 0.5;
      g.fillStyle = col("component.step.playhead", "#eceef1");
      g.fillRect(x, RULER_H, 1.5, H - RULER_H);
    }

    // Linijka
    g.fillStyle = appBg;
    g.fillRect(0, 0, W, RULER_H);
    g.font = "11px system-ui, sans-serif";
    const barEvery =
      v.pxPerStep * 16 >= 28 ? 1 : v.pxPerStep * 16 >= 10 ? 4 : 8;
    for (let bar = Math.floor(s0 / 16); bar * 16 <= s1; bar++) {
      if (bar % barEvery) continue;
      const x = stepToX(v, bar * 16);
      g.fillStyle = bar * 16 < end ? textSec : textMuted;
      g.fillText(String(bar + 1), x + 4, 15);
      g.fillStyle = lineBar;
      g.fillRect(Math.round(x), 5, 1, RULER_H - 5);
    }
  }, [
    size,
    view,
    doc,
    clips,
    lanes,
    tracks,
    selectedClip,
    patternIndex,
    themeVersion,
  ]);

  useEffect(() => draw());

  // pliki dźwięków z klipów audio wczytują się w tle — po wczytaniu dorysuj falę
  useEffect(() => {
    const engine = getEngine();
    if (!engine) return;
    let alive = true;
    const ids = new Set(clips.filter((c) => c.channelId).map((c) => c.channelId!));
    for (const ch of doc.channels) {
      if (ids.has(ch.id) && ch.sample) void engine.samples.ensure(ch.sample.source).then(() => alive && draw());
    }
    return () => {
      alive = false;
    };
  }, [clips, doc.channels, draw]);

  useEffect(() => {
    if (!playing || playMode !== "song") {
      draw();
      return;
    }
    let raf = 0;
    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, playMode, draw]);

  // ---------- Mysz ----------
  const local = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const ensureSongMode = () => {
    if (useProject.getState().playMode !== "song") setPlayMode("song");
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = local(e);
    try {
      canvasRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // brak aktywnego wskaźnika
    }
    canvasRef.current?.focus();
    if (e.button === 1) {
      drag.current = {
        kind: "pan",
        startX: x,
        x0: view.x0,
        startY: y,
        top: view.top,
      };
      return;
    }
    const row = rowAt(view, y, tracks, lanes.length);
    if (!row) return;
    const key = `pl:${Date.now()}`;

    if (row.kind === "track") {
      const hit = hitClip(view, clips, row.index, x);
      if (e.button === 2) {
        if (hit) {
          dispatch(removeClips([hit.clip.id]));
          if (selectedClip === hit.clip.id) setSelectedClip(null);
        }
        return;
      }
      if (e.button !== 0) return;
      if (hit) {
        setSelectedClip(hit.clip.id);
        if (hit.clip.channelId) {
          setBrush(soundBrush(hit.clip.channelId));
          selectChannel(hit.clip.channelId);
        } else {
          setBrush(hit.clip.patternId);
          setActivePattern(hit.clip.patternId);
        }
        drag.current =
          hit.part === "end"
            ? { kind: "resize", clip: hit.clip, key }
            : {
                kind: "move",
                clip: hit.clip,
                grabStep: xToStep(view, x) - hit.clip.start,
                key,
                moved: false,
              };
        return;
      }
      const start = snapStep(xToStep(view, x), snap);
      const clip: Clip = brushSound
        ? {
            id: newId("clip"),
            patternId: "",
            channelId: brushSound.id,
            track: row.index,
            start,
            length: soundSteps(brushSound, doc.bpm),
          }
        : {
            id: newId("clip"),
            patternId: brushPattern.id,
            track: row.index,
            start,
            length: brushPattern.length,
          };
      setMessage(null);
      dispatch(addClip(clip, key));
      setSelectedClip(clip.id);
      ensureSongMode();
      drag.current = {
        kind: "move",
        clip,
        grabStep: xToStep(view, x) - start,
        key,
        moved: true,
      };
      return;
    }

    // Linia automatyzacji
    const lane = lanes[row.index]!;
    const yIn = y - row.y0;
    const idx = hitPoint(view, lane.points, x, yIn);
    if (e.button === 2) {
      if (idx >= 0) {
        dispatch(
          setLanePoints(
            lane.id,
            lane.points.filter((_, i) => i !== idx),
          ),
        );
        seal();
      }
      return;
    }
    if (e.button !== 0) return;
    if (idx >= 0) {
      drag.current = {
        kind: "point",
        laneId: lane.id,
        index: idx,
        y0: row.y0,
        key,
      };
      return;
    }
    const step = e.shiftKey
      ? Math.max(0, Math.round(xToStep(view, x) * 4) / 4)
      : Math.max(0, Math.round(xToStep(view, x)));
    const pts = [...lane.points, { step, value: laneValue(yIn) }].sort(
      (a, b) => a.step - b.step,
    );
    dispatch(setLanePoints(lane.id, pts, key));
    ensureSongMode();
    drag.current = {
      kind: "point",
      laneId: lane.id,
      index: pts.findIndex((p) => p.step === step),
      y0: row.y0,
      key,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    const cv = canvasRef.current;
    const { x, y } = local(e);
    if (!d) {
      if (!cv) return;
      const row = rowAt(view, y, tracks, lanes.length);
      const hit =
        row?.kind === "track" ? hitClip(view, clips, row.index, x) : null;
      cv.style.cursor = hit
        ? hit.part === "end"
          ? "ew-resize"
          : "grab"
        : "default";
      return;
    }
    if (d.kind === "pan") {
      setView((v) => ({
        ...v,
        x0: Math.max(0, d.x0 - (x - d.startX) / v.pxPerStep),
        top: Math.max(0, Math.min(maxTop, d.top - (y - d.startY))),
      }));
      return;
    }
    const current = useProject.getState().doc;
    if (d.kind === "move") {
      const c = current.arrangement.clips.find((cl) => cl.id === d.clip.id);
      if (!c) return;
      const row = rowAt(
        view,
        Math.max(
          RULER_H,
          Math.min(
            y,
            RULER_H + current.arrangement.tracks * TRACK_H - view.top - 1,
          ),
        ),
        current.arrangement.tracks,
        0,
      );
      const track = row?.kind === "track" ? row.index : c.track;
      const start = snapStep(xToStep(view, x) - d.grabStep + snap / 2, snap);
      if (start === c.start && track === c.track) return;
      dispatch(updateClips([{ ...c, start, track }], d.key));
      d.moved = true;
      return;
    }
    if (d.kind === "resize") {
      const c = current.arrangement.clips.find((cl) => cl.id === d.clip.id);
      if (!c) return;
      const sound = c.channelId ? current.channels.find((ch) => ch.id === c.channelId) : undefined;
      // dźwięk przycina się co krok (i nie dłużej niż sam dźwięk), pattern — według siatki
      const grid = sound ? 1 : snap;
      const endStep = Math.max(
        c.start + 1,
        Math.round(xToStep(view, x) / grid) * grid,
      );
      let length = Math.max(
        grid >= 16 ? Math.min(16, c.length) : 1,
        endStep - c.start,
      );
      if (sound) length = Math.min(length, soundSteps(sound, current.bpm));
      if (length !== c.length) dispatch(updateClips([{ ...c, length }], d.key));
      return;
    }
    if (d.kind === "point") {
      const lane = current.arrangement.lanes.find((l) => l.id === d.laneId);
      if (!lane || !lane.points[d.index]) return;
      const raw = xToStep(view, x);
      const step = e.shiftKey
        ? Math.max(0, Math.round(raw * 4) / 4)
        : Math.max(0, Math.round(raw));
      const value = laneValue(y - d.y0);
      const pts = lane.points.map((p, i) =>
        i === d.index ? { step, value } : p,
      );
      const moved = pts[d.index]!;
      pts.sort((a, b) => a.step - b.step);
      d.index = pts.indexOf(moved);
      dispatch(setLanePoints(lane.id, pts, d.key));
    }
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.kind === "pan") return;
    seal();
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = local(e);
    const row = rowAt(view, y, tracks, lanes.length);
    if (row?.kind !== "track") return;
    const hit = hitClip(view, clips, row.index, x);
    if (hit?.clip.channelId) {
      selectChannel(hit.clip.channelId);
      showPanel("sequencer");
    } else if (hit) {
      setActivePattern(hit.clip.patternId);
      showPanel("sequencer");
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const { x } = local(e);
    setView((v) => {
      if (e.ctrlKey) {
        const anchor = xToStep(v, x);
        const px = Math.max(
          0.8,
          Math.min(48, v.pxPerStep * (e.deltaY < 0 ? 1.15 : 1 / 1.15)),
        );
        return { ...v, pxPerStep: px, x0: Math.max(0, anchor - x / px) };
      }
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))
        return {
          ...v,
          x0: Math.max(
            0,
            v.x0 + (e.shiftKey ? e.deltaY : e.deltaX) / v.pxPerStep / 2,
          ),
        };
      return { ...v, top: Math.max(0, Math.min(maxTop, v.top + e.deltaY / 2)) };
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if ((e.key === "Delete" || e.key === "Backspace") && selectedClip) {
      e.preventDefault();
      dispatch(removeClips([selectedClip]));
      setSelectedClip(null);
    }
    if (e.key === "d" && e.ctrlKey && selectedClip) {
      // Ctrl+D: kopia klipu zaraz za nim
      e.preventDefault();
      const c = clips.find((cl) => cl.id === selectedClip);
      if (!c) return;
      const copy: Clip = { ...c, id: newId("clip"), start: c.start + c.length };
      if (!overlaps(clips, copy)) {
        dispatch(addClip(copy));
        setSelectedClip(copy.id);
      }
    }
  };

  // ---------- Linie automatyzacji: wybór celu ----------
  const targetOptions: { key: string; label: string }[] = [
    ...doc.channels.flatMap((c) =>
      AUTO_PARAMS.map((p) => ({
        key: `${c.id}|${p}`,
        label: `${c.name}: ${pl.autoParams[p] ?? p}`,
      })),
    ),
    {
      key: "master",
      label: `${pl.playlist.master}: ${pl.autoParams["volume"]}`,
    },
    {
      key: "master|filter",
      label: `${pl.playlist.master}: ${pl.autoParams["filter"]}`,
    },
  ];

  // ---------- Płynne przejścia ----------
  const [transLen, setTransLen] = useState(16);
  const onTransition = (kind: TransitionKind) => {
    const c = clips.find((cl) => cl.id === selectedClip);
    const end = clips.reduce((m, cl) => Math.max(m, cl.start + cl.length), 0);
    let at: number | null = null;
    if (c) at = kind === "fadeOut" ? c.start + c.length : c.start;
    else if (kind === "fadeIn") at = 0;
    else if (kind === "fadeOut" && end > 0) at = end;
    if (at === null || (at === 0 && kind !== "fadeIn" && kind !== "filterIn")) {
      setMessage(pl.playlist.transitionPick);
      return;
    }
    dispatch(addTransition(kind, at, transLen));
    if (playMode !== "song") setPlayMode("song");
    setMessage(pl.playlist.transitionDone(pl.playlist.transitions[kind] ?? kind));
  };

  const onAddLane = () => {
    const ch = doc.channels.find((c) => c.id === selectedChannelId);
    const target: AutoTarget = ch
      ? { kind: "channel", channelId: ch.id, param: "volume" }
      : { kind: "master", param: "volume" };
    dispatch(addLane(target));
    setView((v) => ({
      ...v,
      top: Math.max(
        0,
        contentHeight(tracks, lanes.length + 1) - (size.h - RULER_H),
      ),
    }));
  };

  const laneLabel = (lane: AutoLane, step: number) => {
    const v = laneValueAt(lane.points, step);
    return v === null ? "" : `${Math.round(v * 100)}%`;
  };

  return (
    <div className="playlist">
      <div className="playlist__toolbar">
        <label className="piano__field" title={pl.playlist.brushHint}>
          <span>{pl.playlist.brush}</span>
          <select
            value={brushValue}
            onChange={(e) => {
              setBrush(e.currentTarget.value);
              setMessage(brushChannel(e.currentTarget.value) ? pl.playlist.soundPick : null);
            }}
          >
            <optgroup label={pl.playlist.patternGroup}>
              {doc.patterns.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
            <optgroup label={pl.playlist.soundGroup}>
              {doc.channels.map((c) => (
                <option key={c.id} value={soundBrush(c.id)}>
                  🔊 {c.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button
          type="button"
          className="button"
          data-tour="add-sound"
          title={pl.playlist.addSoundHint}
          onClick={() =>
            void pickFile("audio/*,.wav,.mp3,.ogg,.flac,.m4a").then(async (file) => {
              if (!file) return;
              const r = await importSoundFile(file);
              if (!r.ok) {
                setMessage(r.message);
                return;
              }
              setBrush(soundBrush(r.channelId));
              setMessage(pl.playlist.soundReady(r.name));
              canvasRef.current?.focus();
            })
          }
        >
          {pl.playlist.addSound}
        </button>
        <span className="piano__sep" />
        <span className="seq__toolbar-label">{pl.playlist.snap}</span>
        <div className="segment" role="group" aria-label={pl.playlist.snap}>
          {SNAPS.map((s) => (
            <button
              key={s.steps}
              type="button"
              className={`segment__item${snap === s.steps ? " is-active" : ""}`}
              aria-pressed={snap === s.steps}
              onClick={() => setSnap(s.steps)}
            >
              {s.label()}
            </button>
          ))}
        </div>
        <span className="piano__sep" />
        <button
          type="button"
          className="button button--ghost"
          disabled={tracks >= MAX_TRACKS}
          onClick={() => dispatch(setTrackCount(tracks + 1))}
        >
          {pl.playlist.addTrack}
        </button>
        <button
          type="button"
          className="button button--ghost"
          disabled={tracks <= MIN_TRACKS}
          onClick={() => dispatch(setTrackCount(tracks - 1))}
        >
          {pl.playlist.removeTrack}
        </button>
        <button
          type="button"
          className="button button--ghost"
          title={pl.playlist.addLaneHint}
          data-tour="add-lane"
          onClick={onAddLane}
        >
          {pl.playlist.addLane}
        </button>
        <span className="piano__sep" />
        <label className="piano__field" title={pl.playlist.transitionHint} data-tour="transition">
          <span>{pl.playlist.transition}</span>
          <select
            value=""
            onChange={(e) => {
              const k = e.currentTarget.value as TransitionKind;
              if (k) onTransition(k);
            }}
          >
            <option value="">{pl.playlist.transitionPlaceholder}</option>
            {TRANSITION_KINDS.map((k) => (
              <option key={k} value={k}>
                {pl.playlist.transitions[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="piano__field" title={pl.playlist.transitionLenHint}>
          <select value={transLen} onChange={(e) => setTransLen(Number(e.currentTarget.value))}>
            <option value={4}>{pl.playlist.transitionLen(4)}</option>
            <option value={8}>{pl.playlist.transitionLen(8)}</option>
            <option value={16}>{pl.playlist.transitionLen(16)}</option>
            <option value={32}>{pl.playlist.transitionLen(32)}</option>
            <option value={64}>{pl.playlist.transitionLen(64)}</option>
          </select>
        </label>
        <span className="seq__toolbar-spacer" />
        <span className={`playlist__hint${message ? " playlist__hint--msg" : ""}`}>{message ?? pl.playlist.hint}</span>
      </div>
      <div className="playlist__body">
        <div className="playlist__heads" style={{ paddingTop: RULER_H }}>
          <div
            className="playlist__heads-inner"
            style={{ transform: `translateY(${-view.top}px)` }}
          >
            {Array.from({ length: tracks }, (_, i) => (
              <div
                key={i}
                className="playlist__track"
                style={{ height: TRACK_H }}
              >
                {pl.playlist.track(i + 1)}
              </div>
            ))}
            {lanes.map((lane) => (
              <div
                key={lane.id}
                className="playlist__lane"
                style={{ height: LANE_H }}
              >
                <select
                  aria-label={pl.playlist.addLane}
                  value={targetKey(lane.target)}
                  onChange={(e) =>
                    dispatch(
                      setLaneTarget(
                        lane.id,
                        parseTarget(e.currentTarget.value),
                      ),
                    )
                  }
                >
                  {targetOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <div className="playlist__lane-row">
                  <span className="playlist__lane-value">
                    {laneLabel(lane, Math.max(0, xToStep(view, 0)))}
                  </span>
                  <button
                    type="button"
                    className="button button--ghost button--icon button--danger"
                    title={pl.playlist.removeLane}
                    aria-label={pl.playlist.removeLane}
                    onClick={() => dispatch(removeLane(lane.id))}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="playlist__canvas">
          <div className="playlist__canvas-area" ref={wrapRef}>
            <canvas
              ref={canvasRef}
              tabIndex={0}
              style={{ width: size.w, height: size.h }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onDoubleClick={onDoubleClick}
              onContextMenu={(e) => e.preventDefault()}
              onWheel={onWheel}
              onKeyDown={onKeyDown}
            />
          </div>
          <HScroll
            x0={view.x0}
            visible={size.w / view.pxPerStep}
            songEnd={songEnd}
            onScroll={(x0) => setView((v) => ({ ...v, x0 }))}
            onZoom={(f) =>
              setView((v) => {
                const center = v.x0 + size.w / v.pxPerStep / 2;
                const px = Math.max(0.8, Math.min(48, v.pxPerStep * f));
                return {
                  ...v,
                  pxPerStep: px,
                  x0: Math.max(0, center - size.w / px / 2),
                };
              })
            }
            onFit={() =>
              setView((v) => ({
                ...v,
                x0: 0,
                pxPerStep: Math.max(
                  0.8,
                  Math.min(48, (size.w - 16) / Math.max(16, songEnd)),
                ),
              }))
            }
          />
        </div>
      </div>
    </div>
  );
}

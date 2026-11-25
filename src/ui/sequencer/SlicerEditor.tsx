import { useEffect, useMemo, useRef, useState } from 'react';
import { getEngine } from '../../engine/engine';
import { SLICE_ROOT } from '../../instruments/generators/sampler';
import { newSeed } from '../../instruments/dsp/random';
import { detectOnsets, gridSlices } from '../../instruments/slicer';
import { noteName, pl } from '../../locale/pl';
import { setSample, setSlices, updateSlice } from '../../project/commands';
import { useProject } from '../../project/store';
import type { Channel, Slice } from '../../project/types';
import { token } from '../../theme/applyTheme';
import { useTheme } from '../../theme/themeStore';
import { useCc0 } from '../../library/cc0';

const H = 96;

/** Mono miks bufora (do analizy). */
export function monoData(buf: AudioBuffer): Float32Array {
  if (buf.numberOfChannels === 1) return buf.getChannelData(0);
  const out = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) out[i]! += d[i]! / buf.numberOfChannels;
  }
  return out;
}

export function autoSlices(buf: AudioBuffer, max = 16): Slice[] {
  return detectOnsets(monoData(buf), buf.sampleRate, { maxSlices: max }).map((start) => ({ start, pitch: 0, reverse: false }));
}

function audition(channelId: string, pitch: number) {
  const e = getEngine();
  if (!e) return;
  const id = e.noteOn(channelId, pitch, 0.9);
  if (id !== null) setTimeout(() => e.noteOff(id), 1500);
}

export function SlicerEditor({ channel }: { channel: Channel }) {
  const sample = channel.sample!;
  const dispatch = useProject((s) => s.dispatch);
  const keyName = useProject((s) => `${pl.noteNames[s.doc.key.root]} ${pl.keyModes[s.doc.key.mode]}`);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [sel, setSel] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const themeVersion = useTheme((t) => t.version);
  const cc0List = useCc0((s) => s.entries);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(600);
  const slices = sample.slices;
  const source = sample.source;

  useEffect(() => {
    let alive = true;
    setState('loading');
    void getEngine()
      ?.sampleBuffer(source)
      .then((b) => {
        if (!alive) return;
        setBuffer(b);
        setState(b ? 'ready' : 'missing');
      });
    return () => {
      alive = false;
    };
  }, [source]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(200, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const peaks = useMemo(() => {
    if (!buffer) return null;
    const data = monoData(buffer);
    const out = new Float32Array(width * 2);
    const per = data.length / width;
    for (let x = 0; x < width; x++) {
      let mn = 0, mx = 0;
      const a = Math.floor(x * per), b = Math.min(data.length, Math.floor((x + 1) * per));
      for (let i = a; i < b; i++) {
        const v = data[i]!;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      out[x * 2] = mn;
      out[x * 2 + 1] = mx;
    }
    return out;
  }, [buffer, width]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(width * dpr);
    cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // półprzezroczyste kolory (motyw Glass) nie mogą się nakładać klatka po klatce
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    const ch = token(`primitive.color.channel.${channel.color + 1}`) || '#ff7a2f';
    g.fillStyle = token('component.piano.bg') || '#0e0f11';
    g.fillRect(0, 0, width, H);
    slices.forEach((s, i) => {
      const x1 = s.start * width;
      const x2 = (slices[i + 1]?.start ?? 1) * width;
      if (i === sel) {
        g.fillStyle = token('semantic.accent.soft') || 'rgba(255,122,47,0.16)';
        g.fillRect(x1, 0, x2 - x1, H);
      } else if (i % 2) {
        g.fillStyle = token('component.piano.row-black') || '#0a0b0d';
        g.fillRect(x1, 0, x2 - x1, H);
      }
    });
    if (peaks) {
      g.fillStyle = ch;
      const mid = H / 2;
      for (let x = 0; x < width; x++) {
        const mn = peaks[x * 2]!, mx = peaks[x * 2 + 1]!;
        g.fillRect(x, mid - mx * (mid - 4), 1, Math.max(1, (mx - mn) * (mid - 4)));
      }
    }
    g.font = '10px system-ui, sans-serif';
    slices.forEach((s, i) => {
      const x = Math.round(s.start * width) + 0.5;
      g.fillStyle = token('semantic.text.primary') || '#eceef1';
      g.fillRect(x, 0, 1, H);
      g.fillText(`${i + 1}${s.reverse ? ' ⟲' : ''}${s.pitch ? ` ${s.pitch > 0 ? '+' : ''}${s.pitch}` : ''}`, x + 3, 11);
    });
  }, [peaks, slices, width, sel, channel.color, themeVersion]);

  const sliceAt = (x: number) => {
    const f = x / width;
    let idx = 0;
    slices.forEach((s, i) => {
      if (s.start <= f) idx = i;
    });
    return idx;
  };
  const localX = (e: React.MouseEvent) => e.clientX - canvasRef.current!.getBoundingClientRect().left;

  const current = slices[sel] ?? slices[0]!;
  const isLoop = source.type === 'loop';

  const newLoop = async () => {
    if (source.type !== 'loop') return;
    const next = { ...source, seed: newSeed() };
    const buf = await getEngine()?.sampleBuffer(next);
    dispatch(setSample(channel.id, { source: next, slices: buf ? autoSlices(buf) : [{ start: 0, pitch: 0, reverse: false }] }));
    setSel(0);
  };

  const cc0Entry = !isLoop && source.type === 'import' ? cc0List.find((e) => e.id === source.id) : undefined;

  return (
    <div className="slicer">
      <div className="slicer__info">
        {isLoop ? pl.slicer.loopInfo(pl.loopStyles[source.style] ?? source.style, keyName, source.bpm) : `📁 ${source.name}`}
        {!isLoop && cc0Entry && <span className="slicer__cc0">✓ {pl.cc0.detail(cc0Entry.author, cc0Entry.source)}</span>}
        {!isLoop && !cc0Entry && <span className="slicer__reminder">⚠ {pl.importAudio.reminder}</span>}
      </div>
      <div className="slicer__wave" ref={wrapRef} title={pl.slicer.editHint}>
        {state === 'ready' ? (
          <canvas
            ref={canvasRef}
            style={{ width, height: H }}
            onClick={(e) => {
              const i = sliceAt(localX(e));
              setSel(i);
              audition(channel.id, slices.length > 1 ? SLICE_ROOT + i : 60);
            }}
            onDoubleClick={(e) => {
              const f = localX(e) / width;
              dispatch(setSlices(channel.id, [...slices, { start: f, pitch: 0, reverse: false }], 'Dodanie cięcia'));
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              const x = localX(e);
              const idx = slices.findIndex((s, i) => i > 0 && Math.abs(s.start * width - x) < 7);
              if (idx > 0) dispatch(setSlices(channel.id, slices.filter((_, i) => i !== idx), 'Usunięcie cięcia'));
            }}
          />
        ) : (
          <p className="slicer__state">{state === 'loading' ? pl.slicer.loading : pl.slicer.missing}</p>
        )}
      </div>
      <div className="slicer__actions">
        <button type="button" className="button" title={pl.slicer.autoHint} disabled={!buffer} onClick={() => buffer && dispatch(setSlices(channel.id, autoSlices(buffer)))}>
          ✂ {pl.slicer.auto}
        </button>
        {[4, 8, 16].map((n) => (
          <button key={n} type="button" className="button button--ghost" onClick={() => dispatch(setSlices(channel.id, gridSlices(n).map((start) => ({ start, pitch: 0, reverse: false }))))}>
            {pl.slicer.grid(n)}
          </button>
        ))}
        <button type="button" className="button button--ghost" title={pl.slicer.wholeHint} onClick={() => dispatch(setSlices(channel.id, [{ start: 0, pitch: 0, reverse: false }]))}>
          {pl.slicer.whole}
        </button>
        {isLoop && (
          <button type="button" className="button button--ghost" title={pl.slicer.newLoopHint} onClick={() => void newLoop()}>
            🎲 {pl.slicer.newLoop}
          </button>
        )}
        {slices.length > 1 && (
          <span className="slicer__slice">
            {pl.slicer.sliceInfo(sel + 1, slices.length)} {noteName(SLICE_ROOT + sel)}
            <span className="slicer__ctrl">
              {pl.slicer.pitch}
              <button type="button" className="button button--icon" aria-label="−1" onClick={() => dispatch(updateSlice(channel.id, sel, { pitch: current.pitch - 1 }))}>
                −
              </button>
              <b>{current.pitch > 0 ? `+${current.pitch}` : current.pitch}</b>
              <button type="button" className="button button--icon" aria-label="+1" onClick={() => dispatch(updateSlice(channel.id, sel, { pitch: current.pitch + 1 }))}>
                +
              </button>
            </span>
            <button
              type="button"
              className={`button${current.reverse ? ' button--on' : ''}`}
              aria-pressed={current.reverse}
              onClick={() => dispatch(updateSlice(channel.id, sel, { reverse: !current.reverse }))}
            >
              ⟲ {pl.slicer.reverse}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

// Sterowanie Voice Studio: mikrofon, nagrywanie, odtwarzanie, obróbka w tle i eksport.
// Stan projektu (klipy, ustawienia) siedzi w doc.voice; tu jest tylko stan „na żywo”.

import { create } from 'zustand';
import { getEngine } from '../engine/engine';
import { safeFileName } from '../export/plan';
import { renderProject } from '../export/render';
import { encodeWav24 } from '../export/wav';
import { loadSample, saveSample } from '../library/sampleStore';
import { pl } from '../locale/pl';
import { newId } from '../project/ids';
import { useProject } from '../project/store';
import type { ProjectDoc } from '../project/types';
import { addTake } from './commands';
import { applyLimiter } from './dsp/chain';
import { mixdown, timelineEnd } from './dsp/mixdown';
import { encodeOggOpus } from './opus';
import recorderUrl from './recorder.worklet.ts?worker&url';
import RenderWorker from './render.worker.ts?worker&inline';
import { emptySession, type VoiceSession, type VoiceSettings } from './types';

/** Najdłuższe pojedyncze nagranie: 6 minut. */
export const MAX_TAKE_SEC = 6 * 60;

export type MicState = 'off' | 'asking' | 'on' | 'denied' | 'error';
export type RenderState = 'empty' | 'working' | 'ready' | 'error';

export interface StudioPrefs {
  deviceId: string;
  /** Wzmocnienie wejścia w dB. */
  inputGain: number;
  monitor: boolean;
  withBeat: boolean;
  /** Ręczna korekta opóźnienia nagrania (ms, dodawana do zmierzonej). */
  latencyMs: number;
}

export interface StudioState extends StudioPrefs {
  mic: MicState;
  devices: { id: string; label: string }[];
  recording: boolean;
  playing: boolean;
  loop: boolean;
  /** Kursor na osi (sekundy). */
  cursor: number;
  selected: string | null;
  /** Piksele na sekundę. */
  zoom: number;
  render: RenderState;
  /** Rośnie, gdy wczytają się nowe nagrania (przerysowanie fali). */
  takesVersion: number;
  exporting: boolean;
  message: { ok: boolean; text: string; file?: string } | null;
}

const PREFS_KEY = 'sb.voice';
const DEFAULT_PREFS: StudioPrefs = { deviceId: '', inputGain: 0, monitor: false, withBeat: true, latencyMs: 0 };

function loadPrefs(): StudioPrefs {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(PREFS_KEY) ?? '{}') as Partial<StudioPrefs>;
    return {
      deviceId: typeof raw.deviceId === 'string' ? raw.deviceId : '',
      inputGain: typeof raw.inputGain === 'number' ? Math.max(-24, Math.min(24, raw.inputGain)) : 0,
      monitor: raw.monitor === true,
      withBeat: raw.withBeat !== false,
      latencyMs: typeof raw.latencyMs === 'number' ? Math.max(-200, Math.min(200, raw.latencyMs)) : 0,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export const useStudio = create<StudioState>(() => ({
  ...loadPrefs(),
  mic: 'off',
  devices: [],
  recording: false,
  playing: false,
  loop: false,
  cursor: 0,
  selected: null,
  zoom: 60,
  render: 'empty',
  takesVersion: 0,
  exporting: false,
  message: null,
}));

/** Szczyt sygnału z mikrofonu (czytany przez miernik co klatkę, bez Reacta). */
export const micMeter = { peak: 0, clipAt: 0 };

const EMPTY: VoiceSession = Object.freeze(emptySession()) as VoiceSession;
export const voiceOf = (doc: ProjectDoc): VoiceSession => doc.voice ?? EMPTY;

export function setPrefs(p: Partial<StudioPrefs>): void {
  useStudio.setState(p);
  const s = useStudio.getState();
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ deviceId: s.deviceId, inputGain: s.inputGain, monitor: s.monitor, withBeat: s.withBeat, latencyMs: s.latencyMs }));
  } catch {
    // brak pamięci
  }
  if ('inputGain' in p && mic) mic.gain.gain.setTargetAtTime(10 ** (s.inputGain / 20), mic.gain.context.currentTime, 0.02);
  if ('monitor' in p && mic) mic.monitor.gain.setTargetAtTime(s.monitor ? 1 : 0, mic.monitor.context.currentTime, 0.02);
  if ('deviceId' in p && mic) void openMic();
}

// ---------- nagrania w pamięci ----------

/** Próbki nagrań (mono, w częstotliwości silnika). */
export const takeData = new Map<string, Float32Array>();
const loadingTakes = new Set<string>();

async function ensureTakes(v: VoiceSession): Promise<void> {
  const engine = getEngine();
  if (!engine) return;
  let added = false;
  for (const t of v.takes) {
    if (takeData.has(t.id) || loadingTakes.has(t.id)) continue;
    loadingTakes.add(t.id);
    try {
      const s = await loadSample(t.id);
      if (s) {
        const buf = await engine.ctx.decodeAudioData(s.bytes.slice(0));
        takeData.set(t.id, buf.getChannelData(0).slice());
        added = true;
      }
    } catch (err) {
      console.warn('Nie udało się wczytać nagrania', t.id, err);
    } finally {
      loadingTakes.delete(t.id);
    }
  }
  if (added) {
    useStudio.setState((s) => ({ takesVersion: s.takesVersion + 1 }));
    rebuildMix();
  }
}

// ---------- miks i obróbka ----------

let raw: Float32Array = new Float32Array(0);
let mixId = 0;
let processed: { mixId: number; l: Float32Array; r: Float32Array } | null = null;
let worker: Worker | null = null;
let reqId = 0;
const pending = new Map<number, (r: { l: Float32Array; r: Float32Array } | null) => void>();
let sentMixId = -1;
let timer: ReturnType<typeof setTimeout> | null = null;

const sr = () => getEngine()?.ctx.sampleRate ?? 44100;

function getWorker(): Worker {
  if (worker) return worker;
  worker = new RenderWorker();
  worker.onmessage = (e: MessageEvent<{ id: number; l?: Float32Array; r?: Float32Array; error?: string }>) => {
    const cb = pending.get(e.data.id);
    pending.delete(e.data.id);
    cb?.(e.data.l && e.data.r ? { l: e.data.l, r: e.data.r } : null);
  };
  worker.onerror = () => {
    for (const cb of pending.values()) cb(null);
    pending.clear();
    worker?.terminate();
    worker = null;
    sentMixId = -1;
  };
  return worker;
}

function process(settings: VoiceSettings): Promise<{ l: Float32Array; r: Float32Array } | null> {
  const w = getWorker();
  const id = ++reqId;
  const msg: { id: number; mixId: number; sr: number; settings: VoiceSettings; mix?: Float32Array } = { id, mixId, sr: sr(), settings };
  if (sentMixId !== mixId) {
    msg.mix = raw.slice();
    sentMixId = mixId;
  }
  return new Promise((resolve) => {
    pending.set(id, resolve);
    w.postMessage(msg, msg.mix ? [msg.mix.buffer] : []);
  });
}

function rebuildMix(): void {
  const v = voiceOf(useProject.getState().doc);
  raw = mixdown(v.clips, takeData, sr());
  mixId++;
  scheduleRender(120);
}

function scheduleRender(delay: number): void {
  if (timer) clearTimeout(timer);
  if (raw.length === 0) {
    processed = null;
    useStudio.setState({ render: 'empty' });
    return;
  }
  useStudio.setState({ render: 'working' });
  timer = setTimeout(() => {
    timer = null;
    void renderNow();
  }, delay);
}

/** Liczy obróbkę od razu; zwraca gotowy dźwięk (albo surowy przy A/B). */
export async function renderNow(): Promise<[Float32Array, Float32Array] | null> {
  if (raw.length === 0) return null;
  const settings = voiceOf(useProject.getState().doc).settings;
  const myMix = mixId;
  if (processed && processed.mixId === myMix && !timer && useStudio.getState().render === 'ready') return settings.bypass ? [raw, raw] : [processed.l, processed.r];
  useStudio.setState({ render: 'working' });
  const res = await process({ ...settings, bypass: false });
  if (myMix !== mixId) return renderNow();
  if (!res) {
    useStudio.setState({ render: 'error' });
    return null;
  }
  processed = { mixId: myMix, ...res };
  useStudio.setState({ render: 'ready' });
  return settings.bypass ? [raw, raw] : [res.l, res.r];
}

// ---------- mikrofon ----------

interface Mic {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  gain: GainNode;
  monitor: GainNode;
  rec: AudioWorkletNode;
  sink: GainNode;
}
let mic: Mic | null = null;
let workletLoaded: Promise<void> | null = null;
let chunks: Float32Array[] = [];
let chunkLen = 0;
let onDone: (() => void) | null = null;

export async function refreshDevices(): Promise<void> {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const devices = all.filter((d) => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId, label: d.label || pl.voice.micN(i + 1) }));
    useStudio.setState({ devices });
  } catch {
    useStudio.setState({ devices: [] });
  }
}

export function closeMic(): void {
  if (!mic) return;
  for (const t of mic.stream.getTracks()) t.stop();
  mic.source.disconnect();
  mic.gain.disconnect();
  mic.monitor.disconnect();
  mic.rec.disconnect();
  mic.sink.disconnect();
  mic = null;
  micMeter.peak = 0;
  useStudio.setState({ mic: 'off' });
}

export async function openMic(): Promise<boolean> {
  const engine = getEngine();
  if (!engine || !navigator.mediaDevices?.getUserMedia) {
    useStudio.setState({ mic: 'error' });
    return false;
  }
  const ctx = engine.ctx;
  closeMic();
  useStudio.setState({ mic: 'asking' });
  try {
    workletLoaded ??= ctx.audioWorklet.addModule(recorderUrl);
    await workletLoaded;
    const { deviceId, inputGain, monitor } = useStudio.getState();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    void ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const gain = ctx.createGain();
    gain.gain.value = 10 ** (inputGain / 20);
    const mon = ctx.createGain();
    mon.gain.value = monitor ? 1 : 0;
    const rec = new AudioWorkletNode(ctx, 'sb-voice-recorder', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers' });
    const sink = ctx.createGain();
    sink.gain.value = 0;
    source.connect(gain);
    gain.connect(rec);
    rec.connect(sink);
    sink.connect(ctx.destination);
    gain.connect(mon);
    mon.connect(ctx.destination);
    rec.port.onmessage = (e: MessageEvent<{ type: string; peak?: number; clip?: boolean; data?: Float32Array }>) => {
      const m = e.data;
      if (m.type === 'level') {
        micMeter.peak = Math.max(m.peak ?? 0, micMeter.peak * 0.85);
        if (m.clip) micMeter.clipAt = performance.now();
      } else if (m.type === 'chunk' && m.data) {
        chunks.push(m.data);
        chunkLen += m.data.length;
        if (chunkLen > MAX_TAKE_SEC * ctx.sampleRate) void stop();
      } else if (m.type === 'done') {
        onDone?.();
        onDone = null;
      }
    };
    mic = { stream, source, gain, monitor: mon, rec, sink };
    stream.getAudioTracks()[0]?.addEventListener('ended', () => closeMic());
    useStudio.setState({ mic: 'on' });
    await refreshDevices();
    return true;
  } catch (err) {
    console.warn('Mikrofon niedostępny', err);
    const denied = err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    useStudio.setState({ mic: denied ? 'denied' : 'error' });
    return false;
  }
}

// ---------- nagrywanie i odtwarzanie ----------

let recInfo: { timelineStart: number; comp: number; withBeat: boolean; startAt: number } | null = null;
let play: { src: AudioBufferSourceNode; gain: GainNode; when: number; from: number; withBeat: boolean; loop: [number, number] | null } | null = null;

const startBeat = () => {
  const st = useProject.getState();
  st.setPlaying(false);
  st.setPlayMode(st.doc.arrangement.clips.length > 0 ? 'song' : 'pattern');
  st.setPlaying(true);
  return getEngine()?.transportStartTime ?? null;
};

export async function record(): Promise<void> {
  const engine = getEngine();
  if (!engine || useStudio.getState().recording) return;
  if (!mic && !(await openMic())) return;
  stopPlayback();
  const ctx = engine.ctx;
  await ctx.resume();
  const { withBeat, latencyMs, cursor } = useStudio.getState();
  chunks = [];
  chunkLen = 0;
  const trackLatency = (mic!.stream.getAudioTracks()[0]?.getSettings() as { latency?: number } | undefined)?.latency ?? 0;
  let startAt: number;
  let timelineStart: number;
  let comp: number;
  if (withBeat) {
    startAt = startBeat() ?? ctx.currentTime + 0.06;
    timelineStart = 0;
    comp = Math.max(0, trackLatency + (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + latencyMs / 1000);
  } else {
    startAt = ctx.currentTime + 0.05;
    timelineStart = cursor;
    comp = Math.max(0, trackLatency + latencyMs / 1000);
  }
  recInfo = { timelineStart, comp, withBeat, startAt };
  mic!.rec.port.postMessage({ type: 'start', at: startAt });
  useStudio.setState({ recording: true, playing: false, message: null });
}

async function finishRecording(): Promise<void> {
  if (!mic || !recInfo) return;
  const info = recInfo;
  recInfo = null;
  await new Promise<void>((resolve) => {
    onDone = resolve;
    mic!.rec.port.postMessage({ type: 'stop' });
    setTimeout(resolve, 1500);
  });
  if (info.withBeat) useProject.getState().setPlaying(false);
  useStudio.setState({ recording: false });
  const rate = getEngine()?.ctx.sampleRate ?? 44100;
  const data = new Float32Array(chunkLen);
  let o = 0;
  for (const c of chunks) {
    data.set(c, o);
    o += c.length;
  }
  chunks = [];
  chunkLen = 0;
  if (data.length < rate * 0.25) return;
  await addTakeFromSamples(data, rate, info.timelineStart, info.comp);
}

/** Dodaje nagranie do projektu (zapis w magazynie + klip na osi). */
export async function addTakeFromSamples(data: Float32Array, rate: number, start: number, offset = 0): Promise<string> {
  const v = voiceOf(useProject.getState().doc);
  const id = newId('voc');
  const name = pl.voice.takeName(v.takes.length + 1);
  const bytes = encodeWav24([data], rate);
  await saveSample({ id, name: `${name}.wav`, bytes, added: Date.now() });
  takeData.set(id, data);
  const clipId = newId('vcl');
  useProject.getState().dispatch(addTake({ id, name, sampleRate: rate, length: data.length }, start, clipId, offset));
  useStudio.setState((s) => ({ selected: clipId, takesVersion: s.takesVersion + 1 }));
  return clipId;
}

function currentBuffer(): AudioBuffer | null {
  const engine = getEngine();
  if (!engine || raw.length === 0) return null;
  const v = voiceOf(useProject.getState().doc);
  const useProc = !v.settings.bypass && processed && processed.mixId === mixId;
  const l = useProc ? processed!.l : raw;
  const r = useProc ? processed!.r : raw;
  const buf = engine.ctx.createBuffer(2, l.length, engine.ctx.sampleRate);
  buf.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
  buf.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
  return buf;
}

function startSource(when: number, from: number, withBeat: boolean, loop: [number, number] | null): void {
  const engine = getEngine();
  const out = engine?.voiceOutput();
  const buf = currentBuffer();
  if (!engine || !out) return;
  const ctx = engine.ctx;
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 10 ** (voiceOf(useProject.getState().doc).volume / 20);
  if (buf) src.buffer = buf;
  if (loop) {
    src.loop = true;
    src.loopStart = loop[0];
    src.loopEnd = loop[1];
  }
  src.connect(gain);
  gain.connect(out);
  const p = { src, gain, when, from, withBeat, loop };
  src.onended = () => {
    if (play !== p) return;
    gain.disconnect();
    if (!withBeat) {
      play = null;
      useStudio.setState({ playing: false });
    }
  };
  const now = ctx.currentTime;
  const offset = Math.max(0, from + Math.max(0, now - when));
  if (buf && (loop || offset < buf.duration)) src.start(Math.max(when, now), Math.max(when, now) === when ? from : offset);
  else if (!withBeat) setTimeout(() => src.onended?.(new Event('ended')), 0);
  play = p;
}

export function startPlayback(): void {
  const engine = getEngine();
  if (!engine) return;
  stop();
  void engine.ctx.resume();
  const { withBeat, loop, selected, cursor } = useStudio.getState();
  const clip = voiceOf(useProject.getState().doc).clips.find((c) => c.id === selected);
  const loopRange: [number, number] | null = loop && clip && !withBeat ? [clip.start, clip.start + clip.duration] : null;
  if (withBeat) {
    const t = startBeat();
    startSource(t ?? engine.ctx.currentTime, 0, true, null);
  } else {
    const from = loopRange && (cursor < loopRange[0] || cursor >= loopRange[1]) ? loopRange[0] : cursor;
    startSource(engine.ctx.currentTime + 0.03, from, false, loopRange);
  }
  useStudio.setState({ playing: true });
}

function stopPlayback(): void {
  if (!play) return;
  const p = play;
  play = null;
  try {
    p.src.stop();
  } catch {
    // nie wystartował
  }
  p.gain.disconnect();
  if (p.withBeat) useProject.getState().setPlaying(false);
  useStudio.setState({ playing: false });
}

export async function stop(): Promise<void> {
  if (useStudio.getState().recording) await finishRecording();
  stopPlayback();
}

/** Bieżąca pozycja odtwarzania na osi (sekundy). */
export function playhead(): number {
  const engine = getEngine();
  const s = useStudio.getState();
  if (!engine) return s.cursor;
  const now = engine.ctx.currentTime - (engine.ctx.outputLatency || 0);
  if (s.recording && recInfo) return Math.max(0, recInfo.timelineStart + now - recInfo.startAt);
  if (!play) return s.cursor;
  let t = play.from + Math.max(0, now - play.when);
  if (play.loop) {
    const [a, b] = play.loop;
    if (t >= b) t = a + ((t - a) % (b - a));
  }
  return t;
}

/** A/B lub nowy dźwięk w trakcie grania: podmień źródło bez zatrzymywania bitu. */
function swapSource(): void {
  if (!play) return;
  const engine = getEngine();
  if (!engine) return;
  const old = play;
  const now = engine.ctx.currentTime;
  let pos = old.from + Math.max(0, now - old.when);
  if (old.loop && pos >= old.loop[1]) pos = old.loop[0] + ((pos - old.loop[0]) % (old.loop[1] - old.loop[0]));
  play = null;
  try {
    old.src.stop(now + 0.01);
  } catch {
    // już stoi
  }
  setTimeout(() => old.gain.disconnect(), 50);
  startSource(now + 0.01, pos + 0.01, old.withBeat, old.loop);
}

// ---------- eksport ----------

export type VoiceExportFormat = 'wav' | 'ogg';

export async function buildExport(format: VoiceExportFormat, withBeat: boolean): Promise<{ bytes: Uint8Array; peak: number } | null> {
  const vocal = await renderNow();
  if (!vocal) return null;
  const doc = useProject.getState().doc;
  const rate = sr();
  let out: [Float32Array, Float32Array] = [vocal[0].slice(), vocal[1].slice()];
  if (withBeat) {
    const engine = getEngine();
    const mode = doc.arrangement.clips.length > 0 ? 'song' : 'pattern';
    const beat = await renderProject(doc, mode, 'song', engine ? { cache: engine.cache, samples: engine.samples } : {});
    const g = 10 ** (voiceOf(doc).volume / 20);
    const len = Math.max(beat.channels[0].length, out[0].length);
    const l = new Float32Array(len);
    const r = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      l[i] = (beat.channels[0][i] ?? 0) + (out[0][i] ?? 0) * g;
      r[i] = (beat.channels[1][i] ?? 0) + (out[1][i] ?? 0) * g;
    }
    out = applyLimiter([l, r], rate, -1);
  }
  const peak = out.reduce((m, c) => c.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0);
  if (format === 'wav') return { bytes: new Uint8Array(encodeWav24(out, rate)), peak };
  const ogg = await encodeOggOpus(out, rate);
  return ogg ? { bytes: ogg, peak } : null;
}

export async function exportVoice(format: VoiceExportFormat, withBeat: boolean): Promise<void> {
  if (useStudio.getState().exporting) return;
  if (raw.length === 0) {
    useStudio.setState({ message: { ok: false, text: pl.voice.exportEmpty } });
    return;
  }
  useStudio.setState({ exporting: true, message: null });
  try {
    const res = await buildExport(format, withBeat);
    if (!res) {
      useStudio.setState({ exporting: false, message: { ok: false, text: format === 'ogg' ? pl.voice.oggUnsupported : pl.voice.exportFailed } });
      return;
    }
    const st = useProject.getState();
    const name = `${safeFileName(st.projectName ?? st.doc.name ?? 'bit')} - ${withBeat ? pl.voice.fileWithBeat : pl.voice.fileVocal}`;
    const api = window.beatmaker?.exports;
    const buf = res.bytes.buffer.slice(res.bytes.byteOffset, res.bytes.byteOffset + res.bytes.byteLength) as ArrayBuffer;
    const file = api ? await api.saveAudio(name, buf, format) : null;
    useStudio.setState({
      exporting: false,
      message: api && !file ? { ok: false, text: pl.voice.exportCancelled } : { ok: true, text: pl.voice.exportDone, ...(file ? { file } : {}) },
    });
  } catch (err) {
    console.error(err);
    useStudio.setState({ exporting: false, message: { ok: false, text: pl.voice.exportFailed } });
  }
}

// ---------- reakcje na zmiany projektu ----------

let wired = false;

/** Podpina Voice Studio pod projekt (raz; wywoływane przy pierwszym otwarciu panelu). */
export function wireStudio(): void {
  if (wired) return;
  wired = true;
  void ensureTakes(voiceOf(useProject.getState().doc));
  rebuildMix();
  useProject.subscribe((s, prev) => {
    const v = voiceOf(s.doc);
    const pv = voiceOf(prev.doc);
    if (v === pv) {
      if (!s.playing && prev.playing && play?.withBeat) stopPlayback();
      return;
    }
    if (v.takes !== pv.takes) void ensureTakes(v);
    if (v.clips !== pv.clips) {
      rebuildMix();
      if (useStudio.getState().selected && !v.clips.some((c) => c.id === useStudio.getState().selected)) useStudio.setState({ selected: null });
    }
    const { bypass: b1, ...a } = v.settings;
    const { bypass: b2, ...b } = pv.settings;
    if (v.settings !== pv.settings && JSON.stringify(a) !== JSON.stringify(b)) scheduleRender(220);
    if (b1 !== b2 && play) swapSource();
    if (v.volume !== pv.volume && play) play.gain.gain.setTargetAtTime(10 ** (v.volume / 20), play.gain.context.currentTime, 0.02);
    if (!s.playing && prev.playing && play?.withBeat) stopPlayback();
  });
  let lastRender: RenderState = useStudio.getState().render;
  useStudio.subscribe((s) => {
    // nowy przeliczony dźwięk w trakcie grania — podmień od razu
    if (s.render === 'ready' && lastRender !== 'ready' && play) swapSource();
    lastRender = s.render;
  });
}

export function timelineLength(): number {
  return timelineEnd(voiceOf(useProject.getState().doc).clips);
}

/** Diagnostyka dla testów automatycznych (bez mikrofonu): dodaje syntetyczny „wokal”. */
(globalThis as unknown as { __sbVoice?: unknown }).__sbVoice = {
  async addSynthetic(seconds = 2, start = 0) {
    wireStudio();
    const rate = sr();
    const data = Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => {
      const f = 220 * 2 ** (0.3 / 12) * (1 + 0.004 * Math.sin(i / 2000));
      let s = 0;
      for (let h = 1; h <= 5; h++) s += Math.sin((2 * Math.PI * f * h * i) / rate) / h;
      return s * 0.25 * Math.min(1, i / 2000);
    });
    return addTakeFromSamples(data, rate, start);
  },
  renderNow: async () => {
    const r = await renderNow();
    return r ? { frames: r[0].length, state: useStudio.getState().render } : null;
  },
  build: async (format: VoiceExportFormat, withBeat: boolean) => {
    const r = await buildExport(format, withBeat);
    return r ? { bytes: r.bytes.length, head: String.fromCharCode(...r.bytes.subarray(0, 4)), peak: r.peak } : null;
  },
  state: () => ({ ...useStudio.getState(), raw: raw.length }),
};

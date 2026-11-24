import { BufferCache } from '../engine/bufferCache';
import { scheduleStep } from '../engine/playStep';
import { SampleBank } from '../engine/sampleBank';
import { automationAt, type PlayMode } from '../engine/sequence';
import { VoicePlayer } from '../engine/voices';
import { loadMixerWorklet, MixerGraph } from '../mixer/graph';
import { LufsMeter } from '../mixer/dsp/lufs';
import { limiterLatency } from '../mixer/dsp/master';
import type { ProjectDoc } from '../project/types';
import { exportPlan, lastAudible, type ExportKind } from './plan';

export const EXPORT_SAMPLE_RATE = 44_100;

export interface RenderResult {
  channels: [Float32Array, Float32Array];
  sampleRate: number;
  lufs: number;
  peak: number;
}

export interface RenderDeps {
  cache?: BufferCache;
  samples?: SampleBank;
  onProgress?: (fraction: number) => void;
}

/**
 * Nagrywa projekt offline tym samym kodem co odtwarzanie na żywo
 * (te same głosy, ten sam mikser, ta sama automatyzacja), dlatego plik brzmi jak w programie.
 */
export async function renderProject(doc: ProjectDoc, mode: PlayMode, kind: ExportKind, deps: RenderDeps = {}): Promise<RenderResult> {
  const sr = EXPORT_SAMPLE_RATE;
  const plan = exportPlan(doc, mode, kind);
  const frames = Math.ceil(plan.renderSeconds * sr);
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: frames, sampleRate: sr });
  await loadMixerWorklet(ctx);
  const mixer = new MixerGraph(ctx, null, ctx.destination, doc);
  mixer.sync(doc);

  const cache = deps.cache ?? new BufferCache(ctx);
  const samples = deps.samples ?? new SampleBank(ctx);
  for (const ch of doc.channels) if (ch.sample) await samples.ensure(ch.sample.source);

  const voices = new VoicePlayer(ctx, cache, samples);
  voices.syncChannels(
    doc.channels.map((c) => c.id),
    (id) => mixer.channelInput(id),
  );

  let first = true;
  for (const s of plan.steps) {
    scheduleStep(doc, mode, s.position, s.time, voices, mixer);
    if (mode === 'song') {
      for (const [key, value] of automationAt(doc, s.position)) mixer.automate(key, value, s.time, first);
      first = false;
    }
  }

  // Postęp: krótkie pauzy co ~5% nagrania.
  const onProgress = deps.onProgress;
  if (onProgress) {
    const parts = 20;
    for (let i = 1; i < parts; i++) {
      const t = (plan.renderSeconds * i) / parts;
      void ctx.suspend(t).then(() => {
        onProgress(i / parts);
        void ctx.resume();
      });
    }
  }

  const rendered = await ctx.startRendering();
  onProgress?.(1);

  const lat = limiterLatency(sr);
  const start = Math.round(plan.cutStart * sr) + lat;
  const musicFrames = Math.round(plan.musicSeconds * sr);
  const fullL = rendered.getChannelData(0);
  const fullR = rendered.getChannelData(1);
  let end = start + musicFrames;
  if (plan.tail) {
    end = Math.max(end, lastAudible([fullL, fullR], end));
    end = Math.min(fullL.length, end + Math.round(0.05 * sr));
  }
  const L = fullL.slice(start, end);
  const R = fullR.slice(start, end);
  if (plan.tail) fadeOut(L, R, Math.round(0.01 * sr));
  return { channels: [L, R], sampleRate: sr, lufs: measureLufs(L, R, sr), peak: peakOf(L, R) };
}

function fadeOut(L: Float32Array, R: Float32Array, n: number): void {
  const len = L.length;
  for (let i = 0; i < Math.min(n, len); i++) {
    const g = i / n;
    L[len - 1 - i]! *= g;
    R[len - 1 - i]! *= g;
  }
}

export function peakOf(L: Float32Array, R: Float32Array): number {
  let p = 0;
  for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]!), Math.abs(R[i]!));
  return p;
}

/** Zintegrowana głośność (LUFS) całego pliku. */
export function measureLufs(L: Float32Array, R: Float32Array, sr: number): number {
  const m = new LufsMeter(sr);
  for (let i = 0; i < L.length; i++) m.add(L[i]!, R[i]!);
  return m.integrated;
}

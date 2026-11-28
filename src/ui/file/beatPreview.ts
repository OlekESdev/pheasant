import { create } from 'zustand';
import { getEngine } from '../../engine/engine';
import { renderProject } from '../../export/render';
import { projectFromTemplate, type Template } from '../../library/templates';
import type { PlayMode } from '../../engine/sequence';
import type { ExportKind } from '../../export/plan';
import { useProject } from '../../project/store';
import type { ProjectDoc } from '../../project/types';

// Odsłuch gotowego bitu w oknie „Nowy projekt”: refren liczony w tle i grany przez master.

export const usePreview = create<{ id: string | null; loading: boolean }>(() => ({ id: null, loading: false }));

let source: AudioBufferSourceNode | null = null;
let token = 0;

export function stopPreview(): void {
  token++;
  try {
    source?.stop();
  } catch {
    // już stoi
  }
  source?.disconnect();
  source = null;
  usePreview.setState({ id: null, loading: false });
}

export interface PreviewSource {
  doc: ProjectDoc;
  mode: PlayMode;
  kind: ExportKind;
}

/** Odsłuch dowolnego bitu (gotowego albo zapisanego) pod kluczem `id`; drugie kliknięcie zatrzymuje. */
export async function previewKey(id: string, make: () => Promise<PreviewSource | null>): Promise<void> {
  const engine = getEngine();
  if (usePreview.getState().id === id) {
    stopPreview();
    return;
  }
  stopPreview();
  if (!engine) return;
  const my = ++token;
  useProject.getState().setPlaying(false);
  usePreview.setState({ id, loading: true });
  try {
    await engine.ctx.resume();
    const srcDoc = await make();
    if (!srcDoc || my !== token) {
      if (my === token) stopPreview();
      return;
    }
    for (const ch of srcDoc.doc.channels) if (ch.sample) await engine.samples.ensure(ch.sample.source);
    const r = await renderProject(srcDoc.doc, srcDoc.mode, srcDoc.kind, { cache: engine.cache, samples: engine.samples });
    if (my !== token) return;
    const out = engine.voiceOutput();
    if (!out) throw new Error('brak wyjścia');
    const buf = engine.ctx.createBuffer(2, r.channels[0].length, r.sampleRate);
    buf.copyToChannel(r.channels[0] as Float32Array<ArrayBuffer>, 0);
    buf.copyToChannel(r.channels[1] as Float32Array<ArrayBuffer>, 1);
    const src = engine.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(out);
    src.onended = () => {
      if (source === src) stopPreview();
    };
    src.start();
    source = src;
    usePreview.setState({ id, loading: false });
  } catch (err) {
    console.warn('Odsłuch bitu nie powiódł się', err);
    if (my === token) stopPreview();
  }
}

export function previewTemplate(t: Template): Promise<void> {
  return previewKey(t.id, async () => ({ doc: projectFromTemplate(t), mode: 'pattern', kind: 'loop' }));
}

/** Pierwsze takty utworu (żeby odsłuch w bibliotece startował szybko). */
export function songIntro(doc: ProjectDoc, bars = 8): PreviewSource {
  const limit = bars * 16;
  const clips = doc.arrangement.clips.filter((c) => c.start < limit).map((c) => ({ ...c, length: Math.min(c.length, limit - c.start) }));
  if (clips.length === 0) return { doc, mode: 'pattern', kind: 'loop' };
  return { doc: { ...doc, arrangement: { ...doc.arrangement, clips } }, mode: 'song', kind: 'song' };
}

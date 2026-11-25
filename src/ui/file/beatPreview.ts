import { create } from 'zustand';
import { getEngine } from '../../engine/engine';
import { renderProject } from '../../export/render';
import { projectFromTemplate, type Template } from '../../library/templates';
import { useProject } from '../../project/store';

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

export async function previewTemplate(t: Template): Promise<void> {
  const engine = getEngine();
  if (usePreview.getState().id === t.id) {
    stopPreview();
    return;
  }
  stopPreview();
  if (!engine) return;
  const my = ++token;
  useProject.getState().setPlaying(false);
  usePreview.setState({ id: t.id, loading: true });
  try {
    await engine.ctx.resume();
    const r = await renderProject(projectFromTemplate(t), 'pattern', 'loop', { cache: engine.cache, samples: engine.samples });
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
    usePreview.setState({ id: t.id, loading: false });
  } catch (err) {
    console.warn('Odsłuch bitu nie powiódł się', err);
    if (my === token) stopPreview();
  }
}

import { create } from 'zustand';
import { getEngine } from '../engine/engine';
import type { PlayMode } from '../engine/sequence';
import { pl } from '../locale/pl';
import { useProject } from '../project/store';
import type { ProjectDoc } from '../project/types';
import { audibleGroups, safeFileName, stemDoc, type ExportKind } from './plan';
import { renderProject } from './render';
import { encodeWav24 } from './wav';

export interface ExportOptions {
  mode: PlayMode;
  kind: ExportKind;
  stems: boolean;
}

export interface ExportState {
  busy: boolean;
  progress: number;
  label: string;
  result: { ok: boolean; text: string; detail?: string; file?: string } | null;
}

export const useExport = create<ExportState>(() => ({ busy: false, progress: 0, label: '', result: null }));

const fmt = (n: number, digits = 1) => (Number.isFinite(n) ? n.toFixed(digits).replace('.', ',') : '−∞');
const toDb = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

function baseName(): string {
  const st = useProject.getState();
  return safeFileName(st.projectName ?? st.doc.name ?? 'beat');
}

/** Nagrywa i zapisuje plik(i). Zwraca po zakończeniu (także po anulowaniu okna zapisu). */
export async function runExport(opts: ExportOptions): Promise<void> {
  const api = window.beatmaker?.exports;
  const doc: ProjectDoc = useProject.getState().doc;
  if (opts.mode === 'song' && doc.arrangement.clips.length === 0) {
    useExport.setState({ result: { ok: false, text: pl.export.empty } });
    return;
  }
  const engine = getEngine();
  const deps = { ...(engine ? { cache: engine.cache, samples: engine.samples } : {}) };
  const name = baseName() + (opts.mode === 'pattern' ? ` - ${safeFileName(doc.patterns.find((p) => p.id === doc.activePatternId)?.name ?? 'pattern')}` : '');
  useExport.setState({ busy: true, progress: 0, label: pl.export.working, result: null });
  try {
    if (!opts.stems) {
      const r = await renderProject(doc, opts.mode, opts.kind, { ...deps, onProgress: (f) => useExport.setState({ progress: f * 0.95 }) });
      const wav = encodeWav24(r.channels, r.sampleRate);
      const detail = pl.export.loudness(fmt(r.lufs), fmt(toDb(r.peak)));
      if (!api) {
        useExport.setState({ busy: false, result: { ok: true, text: pl.export.done, detail } });
        return;
      }
      const file = await api.saveWav(name, wav);
      useExport.setState({
        busy: false,
        progress: 1,
        result: file ? { ok: true, text: pl.export.doneFile, detail, file } : { ok: false, text: pl.export.cancelled },
      });
      return;
    }

    const groups = audibleGroups(doc);
    if (groups.length === 0) {
      useExport.setState({ busy: false, result: { ok: false, text: pl.export.empty } });
      return;
    }
    const folder = api ? await api.pickFolder() : null;
    if (api && !folder) {
      useExport.setState({ busy: false, result: { ok: false, text: pl.export.cancelled } });
      return;
    }
    let lastFile: string | undefined;
    let saved = 0;
    for (const [i, g] of groups.entries()) {
      const label = pl.mixer.groups[g] ?? g;
      useExport.setState({ label: pl.export.stem(label) });
      const r = await renderProject(stemDoc(doc, g), opts.mode, opts.kind, {
        ...deps,
        onProgress: (f) => useExport.setState({ progress: (i + f) / groups.length }),
      });
      if (r.peak < 1e-5) continue; // grupa bez dźwięku w tym fragmencie — bez pustego pliku
      const wav = encodeWav24(r.channels, r.sampleRate);
      if (api && folder) lastFile = await api.saveStem(folder, `${name} - stemy`, `${name} - ${safeFileName(label)}`, wav);
      saved++;
    }
    if (saved === 0) {
      useExport.setState({ busy: false, result: { ok: false, text: pl.export.empty } });
      return;
    }
    useExport.setState({
      busy: false,
      progress: 1,
      result: { ok: true, text: pl.export.doneStems(saved), ...(lastFile ? { file: lastFile } : {}) },
    });
  } catch (err) {
    console.error(err);
    useExport.setState({ busy: false, result: { ok: false, text: pl.export.failed } });
  }
}

/** Diagnostyka (testy automatyczne): nagrywa bez zapisu i zwraca głośność. */
(window as unknown as { __sbRender?: unknown }).__sbRender = async (mode: PlayMode, kind: ExportKind, group?: string, probe?: number[]) => {
  const engine = getEngine();
  const doc = useProject.getState().doc;
  const src = group ? stemDoc(doc, group as Parameters<typeof stemDoc>[1]) : doc;
  const t = performance.now();
  const r = await renderProject(src, mode, kind, engine ? { cache: engine.cache, samples: engine.samples } : {});
  const wav = encodeWav24(r.channels, r.sampleRate);
  // probe: sekundy, wokół których mierzymy głośność w oknach 10 ms (sprawdzanie przerw na łączeniach)
  const rms = (probe ?? []).map((sec) =>
    Array.from({ length: 9 }, (_, k) => {
      const a = Math.max(0, Math.round((sec + (k - 4) * 0.01) * r.sampleRate));
      const ch = r.channels[0];
      let sum = 0;
      for (let i = a; i < a + Math.round(0.01 * r.sampleRate) && i < ch.length; i++) sum += ch[i]! * ch[i]!;
      return Math.round(Math.sqrt(sum / (0.01 * r.sampleRate)) * 1000) / 1000;
    }),
  );
  return { lufs: r.lufs, peak: r.peak, frames: r.channels[0].length, bytes: wav.byteLength, ms: Math.round(performance.now() - t), rms };
};

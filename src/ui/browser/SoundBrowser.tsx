import { useMemo, useRef, useState } from 'react';
import { getEngine } from '../../engine/engine';
import { loopDuration } from '../../instruments/loops';
import { CATEGORIES, searchPresets, type SoundCategory, type SoundPreset } from '../../library/presets';
import { MAX_IMPORT_BYTES, saveSample } from '../../library/sampleStore';
import { pl } from '../../locale/pl';
import { addChannel } from '../../project/commands';
import { newId } from '../../project/ids';
import { useProject } from '../../project/store';
import type { SampleSource, Slice } from '../../project/types';
import { autoSlices } from '../sequencer/SlicerEditor';

function keyRootNote(): number {
  // 808 odsłuchujemy w tonacji projektu (oktawa 1).
  return 24 + useProject.getState().doc.key.root;
}

/** Źródło pętli w tonacji i tempie projektu (2 takty; przy szybkim tempie 4, żeby pętla nie była za krótka). */
function loopSource(p: SoundPreset): SampleSource {
  const { key, bpm } = useProject.getState().doc;
  const bars = loopDuration({ bpm, bars: 2 }) < 4 ? 4 : 2;
  return { type: 'loop', style: p.loop!, seed: p.seed, root: key.root, mode: key.mode, bpm, bars };
}

function previewPreset(p: SoundPreset): void {
  const e = getEngine();
  if (!e) return;
  if (p.loop) {
    e.preview({ kind: 'sampler', params: {}, seed: 1, note: 60, volume: p.volume ?? -6, sample: { source: loopSource(p), slices: [{ start: 0, pitch: 0, reverse: false }] } }, 60);
    return;
  }
  const pitch = p.kind === 'synth' ? 60 + useProject.getState().doc.key.root : undefined;
  e.preview({ kind: p.kind, params: p.params, seed: p.seed, note: keyRootNote(), volume: p.volume ?? -6 }, pitch);
}

function addSampler(name: string, source: SampleSource, slices: Slice[], volume = -6): void {
  const id = newId('ch');
  const s = useProject.getState();
  s.dispatch(addChannel({ name, kind: 'sampler', sample: { source, slices }, note: 48, volume }, id));
  s.selectChannel(id);
}

async function addPreset(p: SoundPreset): Promise<void> {
  if (p.loop) {
    const source = loopSource(p);
    const buf = await getEngine()?.sampleBuffer(source);
    addSampler(p.name, source, buf ? autoSlices(buf) : [{ start: 0, pitch: 0, reverse: false }], p.volume);
    return;
  }
  const id = newId('ch');
  const s = useProject.getState();
  s.dispatch(
    addChannel(
      { name: p.name, kind: p.kind, params: p.params, seed: p.seed, note: keyRootNote(), ...(p.volume !== undefined ? { volume: p.volume } : {}) },
      id,
    ),
  );
  s.selectChannel(id);
  if (p.kind === 'synth') s.showPanel('pianoRoll');
}

export function SoundBrowser() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SoundCategory | 'all'>('all');
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchPresets(query, category), [query, category]);

  const onImport = async (file: File) => {
    setMessage(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage(pl.importAudio.tooBig);
      return;
    }
    const engine = getEngine();
    if (!engine) return;
    try {
      const bytes = await file.arrayBuffer();
      const decoded = await engine.ctx.decodeAudioData(bytes.slice(0));
      if (decoded.duration > 600) {
        setMessage(pl.importAudio.tooLong);
        return;
      }
      const id = newId('smp');
      await saveSample({ id, name: file.name, bytes, added: Date.now() });
      const source: SampleSource = { type: 'import', id, name: file.name };
      engine.samples.put(source, decoded);
      addSampler(file.name.replace(/\.[^.]+$/, '').slice(0, 40), source, autoSlices(decoded));
      setMessage(pl.importAudio.reminder);
    } catch {
      setMessage(pl.importAudio.failed);
    }
  };

  return (
    <div className="browser">
      <input
        className="browser__search"
        type="search"
        placeholder={pl.browser.search}
        aria-label={pl.browser.search}
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      <div className="browser__chips" role="group">
        {(['all', ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            className={`chip${category === c ? ' is-active' : ''}`}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
          >
            {c === 'all' ? pl.browser.all : pl.categories[c]}
          </button>
        ))}
      </div>
      <button type="button" className="button browser__import" title={pl.importAudio.hint} onClick={() => fileRef.current?.click()}>
        📁 {pl.importAudio.button}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aiff"
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (f) void onImport(f);
        }}
      />
      {message && (
        <p className="browser__message" role="status">
          {message}
          <button type="button" className="browser__message-close" aria-label="OK" onClick={() => setMessage(null)}>
            ×
          </button>
        </p>
      )}
      <div className="browser__count">{pl.browser.count(results.length)}</div>
      <ul className="browser__list">
        {results.length === 0 && <li className="browser__none">{pl.browser.none}</li>}
        {results.map((p) => (
          <li key={p.id} className="sound">
            <button
              type="button"
              className="sound__main"
              title={pl.browser.previewHint}
              onClick={() => previewPreset(p)}
              onDoubleClick={() => void addPreset(p)}
            >
              <span className="sound__name">{p.name}</span>
              <span className="sound__tags">{p.tags.slice(0, 3).join(' · ')}</span>
            </button>
            <button type="button" className="sound__add" title={pl.browser.add} aria-label={`${pl.browser.add}: ${p.name}`} onClick={() => void addPreset(p)}>
              +
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

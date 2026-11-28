import { useMemo, useRef, useState } from 'react';
import { getEngine } from '../../engine/engine';
import { loopDuration } from '../../instruments/loops';
import { ensureCc0Sample, searchCc0, useCc0 } from '../../library/cc0';
import { CHARACTERS, GENRES } from '../../library/factory';
import { CATEGORIES, searchPresets, type SoundCategory, type SoundPreset } from '../../library/presets';
import { MAX_IMPORT_BYTES, saveSample } from '../../library/sampleStore';
import { pl } from '../../locale/pl';
import { addBackgroundLoop, addChannel, addLoopToPattern, setBpm } from '../../project/commands';
import { barSlices, detectTempo } from '../../import/tempo';
import { newId } from '../../project/ids';
import { useProject } from '../../project/store';
import type { SampleSource, Slice } from '../../project/types';
import { useDialogs } from '../file/dialogs';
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

/** Cała pętla (bez cięcia) w bieżącym patternie. */
function addLoopInPattern(p: SoundPreset): void {
  const source = loopSource(p);
  const bars = source.type === 'loop' ? source.bars : 2;
  const id = newId('ch');
  const s = useProject.getState();
  s.dispatch(addLoopToPattern({ name: p.name, kind: 'sampler', sample: { source, slices: [{ start: 0, pitch: 0, reverse: false }] }, note: 48, ...(p.volume !== undefined ? { volume: p.volume } : {}) }, bars * 16, id));
  s.selectChannel(id);
  void getEngine()?.sampleBuffer(source);
}

/** Cała pętla (bez cięcia) powtarzana przez cały utwór. */
function addBackground(p: SoundPreset): void {
  const source = loopSource(p);
  const bars = source.type === 'loop' ? source.bars : 2;
  const id = newId('ch');
  const s = useProject.getState();
  s.dispatch(addBackgroundLoop({ name: p.name, kind: 'sampler', sample: { source, slices: [{ start: 0, pitch: 0, reverse: false }] }, note: 48, ...(p.volume !== undefined ? { volume: p.volume } : {}) }, bars * 16, 64, id));
  s.selectChannel(id);
  void getEngine()?.sampleBuffer(source);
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

const TONAL = new Set(['808', 'synth', 'loop']);

async function cc0Source(e: SbCc0Entry): Promise<{ source: SampleSource; buf: AudioBuffer | null } | null> {
  if (!(await ensureCc0Sample(e))) return null;
  const source: SampleSource = { type: 'import', id: e.id, name: e.name };
  const buf = (await getEngine()?.sampleBuffer(source)) ?? null;
  return { source, buf };
}

async function previewCc0(e: SbCc0Entry): Promise<void> {
  const r = await cc0Source(e);
  if (!r) return;
  getEngine()?.preview({ kind: 'sampler', params: {}, seed: 1, note: 60, volume: -6, sample: { source: r.source, slices: [{ start: 0, pitch: 0, reverse: false }] } }, 60);
}

async function addCc0(e: SbCc0Entry): Promise<void> {
  const r = await cc0Source(e);
  if (!r) return;
  const long = (r.buf?.duration ?? 0) > 2;
  addSampler(e.name.slice(0, 40), r.source, long && r.buf ? autoSlices(r.buf) : [{ start: 0, pitch: 0, reverse: false }]);
}

type Category = SoundCategory | 'all' | 'cc0';

export function SoundBrowser() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [genre, setGenre] = useState<string | null>(null);
  const [character, setCharacter] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [tempoAction, setTempoAction] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cc0 = useCc0((s) => s.entries);
  const showDialog = useDialogs((s) => s.show);
  const results = useMemo(() => (category === 'cc0' ? [] : searchPresets(query, category, { genre, character })), [query, category, genre, character]);
  const cc0Results = useMemo(() => searchCc0(cc0, query, category, { genre, character }), [cc0, query, category, genre, character]);
  const total = results.length + cc0Results.length;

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
      // dłuższe nagranie (np. cały bit): wykryj tempo i potnij na takty
      let slices = autoSlices(decoded);
      let note = '';
      setTempoAction(null);
      if (decoded.duration > 6) {
        const mono = decoded.getChannelData(0);
        const t = detectTempo(mono, decoded.sampleRate);
        if (t && t.confidence > 0.03) {
          slices = barSlices(decoded.duration, t.bpm, t.offset).map((start) => ({ start, pitch: 0, reverse: false }));
          note = pl.importAudio.tempo(Math.round(t.bpm));
          setTempoAction(Math.round(t.bpm));
        } else note = pl.importAudio.noTempo;
      }
      addSampler(file.name.replace(/\.[^.]+$/, '').slice(0, 40), source, slices);
      setMessage([note, pl.importAudio.reminder].filter(Boolean).join(' '));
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
        {(['all', ...CATEGORIES, 'cc0'] as const).map((c) => (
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
      <div className="browser__filters">
        <select className="browser__genre" aria-label={pl.browser.genre} value={genre ?? ''} onChange={(e) => setGenre(e.currentTarget.value || null)}>
          <option value="">{pl.browser.anyGenre}</option>
          {GENRES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        {(genre || character) && (
          <button type="button" className="button button--ghost" onClick={() => (setGenre(null), setCharacter(null))}>
            {pl.browser.clearFilters}
          </button>
        )}
      </div>
      <div className="browser__chips browser__chips--small" role="group" aria-label={pl.browser.character}>
        {CHARACTERS.map((c) => (
          <button key={c} type="button" className={`chip chip--small${character === c ? ' is-active' : ''}`} aria-pressed={character === c} onClick={() => setCharacter(character === c ? null : c)}>
            {pl.characters[c] ?? c}
          </button>
        ))}
      </div>
      <div className="browser__imports">
        <button type="button" className="button browser__import" title={pl.importAudio.hint} onClick={() => fileRef.current?.click()}>
          📁 {pl.importAudio.button}
        </button>
        <button type="button" className="button browser__import" title={pl.cc0.hint} onClick={() => showDialog('cc0')}>
          ＋ {pl.cc0.button}
        </button>
      </div>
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
          {tempoAction !== null && (
            <button
              type="button"
              className="button button--primary browser__tempo"
              onClick={() => {
                useProject.getState().dispatch(setBpm(tempoAction));
                setMessage(pl.importAudio.tempoSet(tempoAction));
                setTempoAction(null);
              }}
            >
              {pl.importAudio.setTempo(tempoAction)}
            </button>
          )}
          <button type="button" className="browser__message-close" aria-label="OK" onClick={() => (setMessage(null), setTempoAction(null))}>
            ×
          </button>
        </p>
      )}
      <div className="browser__count">{pl.browser.count(total)}</div>
      <ul className="browser__list">
        {category === 'cc0' && cc0.length === 0 && <li className="browser__none">{pl.browser.cc0Empty}</li>}
        {total === 0 && !(category === 'cc0' && cc0.length === 0) && <li className="browser__none">{pl.browser.none}</li>}
        {cc0Results.map((e) => (
          <li key={e.id} className="sound">
            <button type="button" className="sound__main" title={pl.cc0.detail(e.author, e.source)} onClick={() => void previewCc0(e)} onDoubleClick={() => void addCc0(e)}>
              <span className="sound__name">
                {e.name} <span className="sound__badge">{pl.browser.cc0Badge}</span>
              </span>
              <span className="sound__tags">{[pl.categories[e.category] ?? e.category, ...e.tags.slice(0, 2)].join(' · ')}</span>
            </button>
            <button type="button" className="sound__add" title={pl.browser.add} aria-label={`${pl.browser.add}: ${e.name}`} onClick={() => void addCc0(e)}>
              +
            </button>
          </li>
        ))}
        {results.map((p) => (
          <li key={p.id} className="sound">
            <button
              type="button"
              className="sound__main"
              title={pl.browser.previewHint}
              onClick={() => previewPreset(p)}
              onDoubleClick={() => void addPreset(p)}
            >
              <span className="sound__name">
                {p.name}
                {TONAL.has(p.category) && (
                  <span className="sound__tonal" title={pl.browser.tonal} aria-label={pl.browser.tonal}>
                    ♪
                  </span>
                )}
              </span>
              <span className="sound__tags">{p.tags.slice(0, 3).join(' · ')}</span>
            </button>
            {p.loop && (
              <button
                type="button"
                className="sound__add sound__add--bg"
                title={pl.browser.patternHint}
                aria-label={`${pl.browser.pattern}: ${p.name}`}
                onClick={() => (addLoopInPattern(p), setMessage(pl.browser.patternDone))}
              >
                {pl.browser.pattern}
              </button>
            )}
            {p.loop && (
              <button
                type="button"
                className="sound__add sound__add--bg"
                title={pl.browser.backgroundHint}
                aria-label={`${pl.browser.background}: ${p.name}`}
                onClick={() => (addBackground(p), setMessage(pl.browser.backgroundDone))}
              >
                {pl.browser.background}
              </button>
            )}
            <button type="button" className="sound__add" title={pl.browser.add} aria-label={`${pl.browser.add}: ${p.name}`} onClick={() => void addPreset(p)}>
              +
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

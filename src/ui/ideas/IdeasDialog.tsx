import { useMemo, useState } from 'react';
import { ideaSteps, progFor } from '../../library/assist';
import { applyGroove, autoArrange } from '../../library/ideaCommands';
import { DEFAULT_OCTAVE, IDEA_STYLES, progressionsFor, type IdeaKind } from '../../library/ideas';
import { ARCHETYPES } from '../../library/presets';
import { TEMPLATE_GENRES, TEMPLATES } from '../../library/templates';
import { pl } from '../../locale/pl';
import { useProject } from '../../project/store';
import { Modal } from '../file/FileDialogs';
import { flash, goTo, playPattern, runCommands, setIdeasProg, useIdeas, type IdeasTab } from './ideasState';

const TABS: readonly IdeasTab[] = ['melody', 'chords', 'bass', 'groove', 'song'];

/** Dźwięki proponowane jako „nowy” dla danej partii. */
const NEW_SOUNDS: Record<IdeaKind, readonly string[]> = {
  melody: ['syn-bell', 'syn-piano', 'syn-flute', 'syn-pluck', 'syn-whistle', 'syn-lead', 'syn-marimba', 'syn-guitar', 'syn-strings-stab', 'syn-lead-square'],
  chords: ['syn-soul-keys', 'syn-piano', 'syn-rhodes', 'syn-pad-warm', 'syn-pad-dark', 'syn-strings', 'syn-organ', 'syn-choir', 'syn-keys-lofi', 'syn-guitar', 'syn-pad-glass'],
  bass: ['808-trap-long', '808-drill-glide', '808-distorted', '808-clean-sub', '808-warm-laidback', '808-boombap-sub', 'syn-sub', 'syn-bass', 'syn-reese'],
};

function NotesTab({ kind }: { kind: IdeaKind }) {
  const doc = useProject((s) => s.doc);
  const remembered = useIdeas((s) => s.prog);
  const prog = progFor(doc, remembered);
  const [style, setStyle] = useState(IDEA_STYLES[kind][0]!.id);
  const [long, setLong] = useState(kind === 'melody');
  const [octave, setOctave] = useState(DEFAULT_OCTAVE[kind] + (kind === 'melody' ? 1 : 0));
  const candidates = useMemo(() => doc.channels.filter((c) => (kind === 'bass' ? c.kind === 'bass808' || c.kind === 'synth' : c.kind === 'synth')), [doc.channels, kind]);
  const [target, setTarget] = useState<string>('auto');
  const [msg, setMsg] = useState<string | null>(null);
  const sounds = NEW_SOUNDS[kind].map((id) => ARCHETYPES.find((a) => a.id === id)!).filter(Boolean);
  const styles = IDEA_STYLES[kind];
  const cur = styles.find((s) => s.id === style) ?? styles[0]!;

  const insert = () => {
    const live = useProject.getState().doc;
    const preset = target.startsWith('new:') ? sounds.find((s) => s.id === target.slice(4)) : undefined;
    const t = target === 'auto' ? undefined : preset ? { preset: preset.id, name: preset.name } : target;
    const { commands, channelId } = ideaSteps(live, kind, cur.id, prog, long, t, octave);
    runCommands(commands);
    setIdeasProg(prog);
    const st = useProject.getState();
    st.selectChannel(channelId);
    if (preset) setTarget(channelId);
    setMsg(pl.ideas.inserted(cur.name, st.doc.channels.find((c) => c.id === channelId)?.name ?? ''));
    playPattern();
  };

  return (
    <div className="ideas__body">
      <div className="ideas__row">
        <label className="ideas__field" title={pl.ideas.progHint}>
          {pl.ideas.prog}
          <select className="voice__select" value={prog} onChange={(e) => setIdeasProg(e.target.value)}>
            {progressionsFor(doc.key.mode).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.mood})
              </option>
            ))}
          </select>
        </label>
        <label className="ideas__field">
          {pl.ideas.target}
          <select className="voice__select" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="auto">— {pl.ideas.newSound.replace(':', '')} / wolny —</option>
            {candidates.length > 0 && (
              <optgroup label={pl.ideas.existing}>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={pl.ideas.newSound}>
              {sounds.map((s) => (
                <option key={s.id} value={`new:${s.id}`}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="ideas__field" title={pl.ideas.bars8Hint}>
          {pl.ideas.length}
          <select className="voice__select" value={long ? '8' : '4'} onChange={(e) => setLong(e.target.value === '8')}>
            <option value="4">{pl.ideas.bars4}</option>
            <option value="8">{pl.ideas.bars8}</option>
          </select>
        </label>
        <span className="ideas__field">
          {pl.ideas.octave}
          <span className="ideas__octave">
            <button type="button" className="button button--icon" title={pl.ideas.lower} disabled={octave <= (kind === 'bass' ? 0 : 2)} onClick={() => setOctave((o) => o - 1)}>
              −
            </button>
            <button type="button" className="button button--icon" title={pl.ideas.higher} disabled={octave >= (kind === 'bass' ? 2 : 6)} onClick={() => setOctave((o) => o + 1)}>
              +
            </button>
          </span>
        </span>
      </div>
      <div className="ideas__styles" role="listbox" aria-label={pl.ideas.style}>
        {styles.map((s) => (
          <button key={s.id} type="button" role="option" aria-selected={s.id === cur.id} className={`ideas__style${s.id === cur.id ? ' is-on' : ''}`} onClick={() => setStyle(s.id)} onDoubleClick={insert}>
            <strong>{s.name}</strong>
            <span>{s.hint}</span>
          </button>
        ))}
      </div>
      <div className="ideas__foot">
        <span className="ideas__msg">{msg}</span>
        <button type="button" className="button button--primary" onClick={insert}>
          {pl.ideas.insert}
        </button>
      </div>
    </div>
  );
}

function GrooveTab() {
  const [genre, setGenre] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const bpm = useProject((s) => s.doc.bpm);
  const list = TEMPLATES.filter((t) => !genre || t.genre === genre).sort((a, b) => Math.abs(a.bpm - bpm) - Math.abs(b.bpm - bpm));
  return (
    <div className="ideas__body">
      <p className="modal__text modal__text--muted">{pl.ideas.grooveIntro}</p>
      <div className="templates__genres">
        {[null, ...TEMPLATE_GENRES].map((g) => (
          <button key={g ?? 'all'} type="button" className={`chip${genre === g ? ' is-active' : ''}`} onClick={() => setGenre(g)}>
            {g ?? pl.newProject.all}
          </button>
        ))}
      </div>
      <div className="ideas__styles">
        {list.map((t) => (
          <button
            key={t.id}
            type="button"
            className="ideas__style"
            onClick={() => {
              runCommands([applyGroove(t.rows)]);
              setMsg(pl.ideas.inserted(pl.ideas.tabs['groove']!, t.name));
              playPattern();
            }}
          >
            <strong>
              {t.name} <em>{t.bpm} BPM</em>
            </strong>
            <span>{t.rows.map((r) => r.name).join(' · ')}</span>
          </button>
        ))}
      </div>
      <div className="ideas__foot">
        <span className="ideas__msg">{msg}</span>
      </div>
    </div>
  );
}

function SongTab({ onClose }: { onClose: () => void }) {
  return (
    <div className="ideas__body">
      <h3 className="ideas__h">{pl.ideas.songTitle}</h3>
      <p className="modal__text">{pl.ideas.songText}</p>
      <div className="ideas__foot">
        <span />
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            const st = useProject.getState();
            runCommands([autoArrange()]);
            st.setPlaying(false);
            st.setPlayMode('song');
            st.setWorkspace('arrange');
            flash(pl.ideas.songDone);
            onClose();
          }}
        >
          {pl.ideas.songDo}
        </button>
      </div>
    </div>
  );
}

export function IdeasDialog({ onClose }: { onClose: () => void }) {
  const tab = useIdeas((s) => s.tab);
  return (
    <Modal title={pl.ideas.title} onClose={onClose}>
      <div className="ideas">
        <p className="modal__text modal__text--muted">{pl.ideas.intro}</p>
        <div className="segment ideas__tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={`segment__item${tab === t ? ' is-active' : ''}`} onClick={() => useIdeas.setState({ tab: t })}>
              {pl.ideas.tabs[t]}
            </button>
          ))}
        </div>
        {tab === 'groove' ? <GrooveTab /> : tab === 'song' ? <SongTab onClose={onClose} /> : <NotesTab key={tab} kind={tab} />}
        <div className="modal__actions">
          <button type="button" className="button" onClick={onClose}>
            {pl.ideas.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function HowToDialog({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const fold = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = fold(q).split(/\s+/).filter(Boolean);
  const items = pl.howto.items.filter((i) => words.every((w) => fold(`${i.q} ${i.a}`).includes(w)));
  return (
    <Modal title={pl.howto.title} onClose={onClose}>
      <div className="howto">
        <input className="howto__search" type="search" autoFocus placeholder={pl.howto.search} value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="howto__list">
          {items.map((i) => (
            <li key={i.q} className="howto__item">
              <div>
                <strong>{i.q}</strong>
                <p>{i.a}</p>
              </div>
              {i.go && (
                <button type="button" className="button" onClick={() => goTo(i.go!)}>
                  {pl.howto.show}
                </button>
              )}
            </li>
          ))}
          {items.length === 0 && <li className="howto__none">{pl.howto.none}</li>}
        </ul>
        <div className="modal__actions">
          <button type="button" className="button" onClick={onClose}>
            {pl.ideas.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}

import { getEngine } from '../../engine/engine';
import { newSeed } from '../../instruments/dsp/random';
import { getGenerator } from '../../instruments/registry';
import { noteName, pl } from '../../locale/pl';
import { moveChannel, randomizeChannel, removeChannel, setChannelParam, setChannelProps } from '../../project/commands';
import { useProject } from '../../project/store';
import { Knob } from '../controls/Knob';
import { SlicerEditor } from './SlicerEditor';

const NOTE_RANGE = Array.from({ length: 37 }, (_, i) => 24 + i); // C1…C4

/** Edytor wybranego dźwięku: pokrętła, wariant, odsłuch. */
export function ChannelEditor() {
  const ch = useProject((s) => s.doc.channels.find((c) => c.id === s.selectedChannelId) ?? null);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const showPanel = useProject((s) => s.showPanel);
  if (!ch) return null;
  const gen = getGenerator(ch.kind);
  const preview = (override = ch) => getEngine()?.preview(override);

  return (
    <section
      className="editor"
      aria-label={ch.name}
      style={{ ['--ch-color' as string]: `var(--p-color-channel-${ch.color + 1})` }}
    >
      <div className="editor__head">
        <span className="editor__swatch" aria-hidden="true" />
        <input
          className="editor__name"
          aria-label={pl.editor.name}
          defaultValue={ch.name}
          key={ch.id + ch.name}
          maxLength={40}
          onBlur={(e) => dispatch(setChannelProps(ch.id, { name: e.currentTarget.value }))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        <span className="editor__kind">{pl.kinds[ch.kind]}</span>
        <span className="editor__seed" title={pl.editor.seed}>
          #{ch.seed}
        </span>
      </div>

      <div className="editor__body">
        <div className="editor__knobs">
          {gen.params.filter((p) => !p.hidden).map((p) => (
            <Knob
              key={p.id}
              label={pl.params[p.id] ?? p.id}
              value={ch.params[p.id] ?? p.default}
              defaultValue={p.default}
              min={p.min}
              max={p.max}
              {...(p.curve ? { curve: p.curve } : {})}
              unit={p.unit}
              onChange={(v) => dispatch(setChannelParam(ch.id, p.id, v))}
              onCommit={() => {
                seal();
                preview(useProject.getState().doc.channels.find((c) => c.id === ch.id) ?? ch);
              }}
            />
          ))}
          {gen.engine === 'buffer' && gen.tonal && (
            <label className="editor__note" title={pl.editor.noteHint}>
              <span className="knob__label">{pl.editor.note}</span>
              <select
                value={ch.note}
                onChange={(e) => {
                  const note = Number(e.currentTarget.value);
                  dispatch(setChannelProps(ch.id, { note }));
                  preview({ ...ch, note });
                }}
              >
                {NOTE_RANGE.map((n) => (
                  <option key={n} value={n}>
                    {noteName(n)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="editor__actions">
          <button
            type="button"
            className="button button--primary"
            title={pl.editor.variantHint}
            onClick={() => {
              dispatch(randomizeChannel(ch.id, newSeed()));
              const updated = useProject.getState().doc.channels.find((c) => c.id === ch.id);
              if (updated) preview(updated);
            }}
          >
            🎲 {pl.editor.variant}
          </button>
          <button type="button" className="button" onClick={() => preview()}>
            ▶ {pl.editor.preview}
          </button>
          <button type="button" className="button" title={pl.editor.openPianoHint} onClick={() => showPanel('pianoRoll')}>
            ♫ {pl.editor.openPiano}
          </button>
          <div className="editor__row">
            <button type="button" className="button button--icon" title={pl.editor.moveUp} aria-label={pl.editor.moveUp} onClick={() => dispatch(moveChannel(ch.id, -1))}>
              ↑
            </button>
            <button type="button" className="button button--icon" title={pl.editor.moveDown} aria-label={pl.editor.moveDown} onClick={() => dispatch(moveChannel(ch.id, 1))}>
              ↓
            </button>
            <button type="button" className="button button--ghost button--danger" title={pl.editor.removeHint} onClick={() => dispatch(removeChannel(ch.id))}>
              {pl.editor.remove}
            </button>
          </div>
        </div>
      </div>
      {gen.engine === 'sampler' && ch.sample && <SlicerEditor channel={ch} />}
    </section>
  );
}

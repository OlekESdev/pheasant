import { memo } from 'react';
import { pl } from '../../locale/pl';
import { setChannelProps } from '../../project/commands';
import { useProject } from '../../project/store';
import type { Channel } from '../../project/types';
import { Knob } from '../controls/Knob';

interface Props {
  channel: Channel;
  steps: number[];
  noteCount: number;
  length: number;
  selected: boolean;
  onStepDown: (channelId: string, step: number, on: boolean) => void;
  onStepEnter: (channelId: string, step: number) => void;
}

export const ChannelRow = memo(function ChannelRow({ channel: ch, steps, noteCount, length, selected, onStepDown, onStepEnter }: Props) {
  const dispatch = useProject((s) => s.dispatch);
  const select = useProject((s) => s.selectChannel);
  const seal = useProject((s) => s.sealHistory);
  const showPanel = useProject((s) => s.showPanel);

  return (
    <div
      data-channel={ch.id}
      className={`seq__row${selected ? ' is-selected' : ''}${ch.mute ? ' is-muted' : ''}`}
      style={{ ['--ch-color' as string]: `var(--p-color-channel-${ch.color + 1})` }}
    >
      <div className="seq__head">
        <span className="seq__color" aria-hidden="true" />
        <button
          type="button"
          className={`seq__toggle${ch.mute ? ' is-on' : ''}`}
          title={pl.sequencer.mute}
          aria-pressed={ch.mute}
          onClick={() => dispatch(setChannelProps(ch.id, { mute: !ch.mute }))}
        >
          M
        </button>
        <button
          type="button"
          className={`seq__toggle seq__toggle--solo${ch.solo ? ' is-on' : ''}`}
          title={pl.sequencer.solo}
          aria-pressed={ch.solo}
          onClick={() => dispatch(setChannelProps(ch.id, { solo: !ch.solo }))}
        >
          S
        </button>
        <button
          type="button"
          className="seq__name"
          onClick={() => select(ch.id)}
          onDoubleClick={() => {
            select(ch.id);
            showPanel('pianoRoll');
          }}
          title={`${ch.name} — ${pl.sequencer.nameHint}`}
        >
          {ch.name}
          {noteCount > 0 && <span className="seq__notes" title={pl.sequencer.notesBadge(noteCount)}>♫</span>}
        </button>
        <Knob
          size="sm"
          showLabel={false}
          label={pl.sequencer.volume}
          value={ch.volume}
          defaultValue={-6}
          min={-60}
          max={6}
          unit="dB"
          onChange={(v) => dispatch(setChannelProps(ch.id, { volume: v }, `vol:${ch.id}`))}
          onCommit={seal}
        />
        <Knob
          size="sm"
          showLabel={false}
          bipolar
          label={pl.sequencer.pan}
          value={ch.pan}
          defaultValue={0}
          min={-1}
          max={1}
          unit="pan"
          onChange={(v) => dispatch(setChannelProps(ch.id, { pan: v }, `pan:${ch.id}`))}
          onCommit={seal}
        />
      </div>
      <div className="seq__steps" title={pl.sequencer.stepHint}>
        {Array.from({ length }, (_, i) => {
          const v = steps[i] ?? 0;
          const on = v > 0;
          return (
            <button
              key={i}
              type="button"
              data-i={i}
              className={`step${on ? ' is-on' : ''}${Math.floor(i / 4) % 2 === 1 ? ' is-alt' : ''}${i % 16 === 0 ? ' is-bar' : ''}`}
              style={on ? { opacity: 0.45 + 0.55 * Math.min(1, v / 100) } : undefined}
              aria-label={`${ch.name}, krok ${i + 1}`}
              aria-pressed={on}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                onStepDown(ch.id, i, on);
              }}
              onPointerEnter={(e) => {
                if (e.buttons & 1) onStepEnter(ch.id, i);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onStepDown(ch.id, i, on);
              }}
            />
          );
        })}
      </div>
    </div>
  );
});

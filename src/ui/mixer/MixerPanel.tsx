import { useEffect, useState, type ReactNode } from 'react';
import { pl } from '../../locale/pl';
import { setChannelGroup, setChannelMix, setChannelProps, setFxMix, setGroupMix, setMasterMix } from '../../project/commands';
import { busMeterId, MASTER_METER, meterBus } from '../../project/meters';
import { useProject } from '../../project/store';
import { GROUP_IDS, type Channel, type ChannelMix, type DelayTime, type GroupId } from '../../project/types';
import { Knob } from '../controls/Knob';
import { Fader } from './Fader';
import { MeterCanvas } from './MeterCanvas';

const FADER_H = 120;

type KnobDef = { id: keyof ChannelMix; min: number; max: number; def: number; unit: string; curve?: 'log'; bipolar?: boolean };
const CHANNEL_KNOBS: KnobDef[] = [
  { id: 'trim', min: -24, max: 24, def: 0, unit: 'dB', bipolar: true },
  { id: 'hpf', min: 20, max: 1000, def: 20, unit: 'Hz', curve: 'log' },
  { id: 'low', min: -12, max: 12, def: 0, unit: 'dB', bipolar: true },
  { id: 'mid', min: -12, max: 12, def: 0, unit: 'dB', bipolar: true },
  { id: 'high', min: -12, max: 12, def: 0, unit: 'dB', bipolar: true },
  { id: 'comp', min: 0, max: 1, def: 0, unit: '%' },
  { id: 'sat', min: 0, max: 1, def: 0, unit: '%' },
  { id: 'duck', min: 0, max: 1, def: 0, unit: '%' },
  { id: 'reverb', min: 0, max: 1, def: 0, unit: '%' },
  { id: 'delay', min: 0, max: 1, def: 0, unit: '%' },
];
const KNOB_LABEL: Record<string, string> = {
  trim: pl.mixer.trim, hpf: pl.mixer.hpf, low: pl.mixer.low, mid: pl.mixer.mid, high: pl.mixer.high,
  comp: pl.mixer.comp, sat: pl.mixer.sat, duck: pl.mixer.duck, reverb: pl.mixer.rev, delay: pl.mixer.dly,
};
const KNOB_HINT: Record<string, string> = { ...pl.mixer.hints, reverb: pl.mixer.hints['rev']!, delay: pl.mixer.hints['dly']! };

function StripShell(props: { className?: string; color?: string; title: ReactNode; children: ReactNode; meterId: string; fader: ReactNode; footer?: ReactNode }) {
  return (
    <section className={`strip ${props.className ?? ''}`} style={props.color ? { ['--ch-color' as string]: props.color } : undefined}>
      <header className="strip__head">{props.title}</header>
      <div className="strip__knobs">{props.children}</div>
      <div className="strip__bottom">
        {props.fader}
        <MeterCanvas id={props.meterId} height={FADER_H} />
      </div>
      {props.footer && <footer className="strip__foot">{props.footer}</footer>}
    </section>
  );
}

function ChannelStrip({ ch, clipping }: { ch: Channel; clipping: boolean }) {
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const select = useProject((s) => s.selectChannel);
  const selected = useProject((s) => s.selectedChannelId === ch.id);
  return (
    <StripShell
      className={`${clipping ? 'is-clip' : ''}${selected ? ' is-selected' : ''}`}
      color={`var(--p-color-channel-${ch.color + 1})`}
      meterId={ch.id}
      title={
        <>
          <button type="button" className="strip__name" onClick={() => select(ch.id)} title={ch.name}>
            {ch.name}
          </button>
          <select className="strip__group" value={ch.group} title={pl.mixer.groupHint} onChange={(e) => dispatch(setChannelGroup(ch.id, e.currentTarget.value as GroupId))}>
            {GROUP_IDS.map((g) => (
              <option key={g} value={g}>
                {pl.mixer.groups[g]}
              </option>
            ))}
          </select>
        </>
      }
      fader={
        <Fader label={`${pl.mixer.fader}: ${ch.name}`} db={ch.volume} defaultDb={-6} height={FADER_H} onChange={(v) => dispatch(setChannelProps(ch.id, { volume: v }, `vol:${ch.id}`))} onCommit={seal} />
      }
      footer={
        <>
          <Knob size="sm" showLabel={false} bipolar label={pl.mixer.pan} value={ch.pan} defaultValue={0} min={-1} max={1} unit="pan" onChange={(v) => dispatch(setChannelProps(ch.id, { pan: v }, `pan:${ch.id}`))} onCommit={seal} />
          <button type="button" className={`seq__toggle${ch.mute ? ' is-on' : ''}`} title={pl.mixer.mute} aria-pressed={ch.mute} onClick={() => dispatch(setChannelProps(ch.id, { mute: !ch.mute }))}>
            M
          </button>
          <button type="button" className={`seq__toggle seq__toggle--solo${ch.solo ? ' is-on' : ''}`} title={pl.mixer.solo} aria-pressed={ch.solo} onClick={() => dispatch(setChannelProps(ch.id, { solo: !ch.solo }))}>
            S
          </button>
        </>
      }
    >
      {CHANNEL_KNOBS.map((k) => (
        <Knob
          key={k.id}
          size="sm"
          showValue={false}
          label={KNOB_LABEL[k.id]!}
          title={`${KNOB_HINT[k.id] ?? KNOB_LABEL[k.id]}`}
          value={ch.mix[k.id]}
          defaultValue={k.def}
          min={k.min}
          max={k.max}
          {...(k.curve ? { curve: k.curve } : {})}
          {...(k.bipolar ? { bipolar: true } : {})}
          unit={k.unit}
          onChange={(v) => dispatch(setChannelMix(ch.id, { [k.id]: v }, `mix:${ch.id}:${k.id}`))}
          onCommit={seal}
        />
      ))}
    </StripShell>
  );
}

function GroupStrip({ g, clipping }: { g: GroupId; clipping: boolean }) {
  const bus = useProject((s) => s.doc.mixer.groups[g]);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const knob = (id: 'low' | 'mid' | 'high' | 'comp', min: number, max: number, unit: string, bipolar = false) => (
    <Knob
      size="sm"
      showValue={false}
      label={KNOB_LABEL[id]!}
      title={KNOB_HINT[id] ?? KNOB_LABEL[id]!}
      value={bus[id]}
      defaultValue={0}
      min={min}
      max={max}
      unit={unit}
      {...(bipolar ? { bipolar: true } : {})}
      onChange={(v) => dispatch(setGroupMix(g, { [id]: v }, `grp:${g}:${id}`))}
      onCommit={seal}
    />
  );
  return (
    <StripShell
      className={`strip--group${clipping ? ' is-clip' : ''}`}
      meterId={busMeterId(g)}
      title={<span className="strip__title">{pl.mixer.groups[g]}</span>}
      fader={<Fader label={`${pl.mixer.fader}: ${pl.mixer.groups[g]}`} db={bus.volume} defaultDb={0} height={FADER_H} onChange={(v) => dispatch(setGroupMix(g, { volume: v }, `grp:${g}:vol`))} onCommit={seal} />}
      footer={
        <>
          <Knob size="sm" showLabel={false} bipolar label={pl.mixer.pan} value={bus.pan} defaultValue={0} min={-1} max={1} unit="pan" onChange={(v) => dispatch(setGroupMix(g, { pan: v }, `grp:${g}:pan`))} onCommit={seal} />
          <button type="button" className={`seq__toggle${bus.mute ? ' is-on' : ''}`} title={pl.mixer.mute} aria-pressed={bus.mute} onClick={() => dispatch(setGroupMix(g, { mute: !bus.mute }))}>
            M
          </button>
        </>
      }
    >
      {knob('low', -12, 12, 'dB', true)}
      {knob('mid', -12, 12, 'dB', true)}
      {knob('high', -12, 12, 'dB', true)}
      {knob('comp', 0, 1, '%')}
    </StripShell>
  );
}

function FxStrip({ which }: { which: 'reverb' | 'delay' }) {
  const fx = useProject((s) => s.doc.mixer.fx);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const isRev = which === 'reverb';
  return (
    <section className="strip strip--fx">
      <header className="strip__head">
        <span className="strip__title">{isRev ? pl.mixer.reverb : pl.mixer.delay}</span>
      </header>
      <div className="strip__knobs">
        {isRev ? (
          <>
            <Knob size="sm" label={pl.mixer.size} value={fx.reverbSize} defaultValue={0.6} min={0} max={1} unit="%" onChange={(v) => dispatch(setFxMix({ reverbSize: v }, 'fx:size'))} onCommit={seal} />
            <Knob size="sm" label={pl.mixer.damp} value={fx.reverbDamp} defaultValue={0.45} min={0} max={1} unit="%" onChange={(v) => dispatch(setFxMix({ reverbDamp: v }, 'fx:damp'))} onCommit={seal} />
          </>
        ) : (
          <>
            <label className="strip__select">
              <span className="knob__label">{pl.mixer.time}</span>
              <select value={fx.delayTime} onChange={(e) => dispatch(setFxMix({ delayTime: e.currentTarget.value as DelayTime }))}>
                {(['1/8', '3/16', '1/4'] as const).map((t) => (
                  <option key={t} value={t}>
                    {pl.mixer.delayTimes[t]}
                  </option>
                ))}
              </select>
            </label>
            <Knob size="sm" label={pl.mixer.feedback} value={fx.delayFeedback} defaultValue={0.35} min={0} max={0.9} unit="%" onChange={(v) => dispatch(setFxMix({ delayFeedback: v }, 'fx:fb'))} onCommit={seal} />
          </>
        )}
      </div>
      <div className="strip__bottom">
        <Fader
          label={`${pl.mixer.fader}: ${isRev ? pl.mixer.reverb : pl.mixer.delay}`}
          db={isRev ? fx.reverbReturn : fx.delayReturn}
          defaultDb={isRev ? -6 : -8}
          height={FADER_H}
          onChange={(v) => dispatch(setFxMix(isRev ? { reverbReturn: v } : { delayReturn: v }, `fx:ret:${which}`))}
          onCommit={seal}
        />
      </div>
    </section>
  );
}

const fmtLufs = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? '—' : v.toFixed(1).replace('.', ','));

function LufsReadout() {
  const [v, setV] = useState({ m: -Infinity, s: -Infinity, i: -Infinity, gr: 0 });
  useEffect(() => {
    const id = setInterval(() => {
      const m = meterBus.get(MASTER_METER);
      if (m) setV({ m: m.lufsM ?? -Infinity, s: m.lufsS ?? -Infinity, i: m.lufsI ?? -Infinity, gr: m.gr });
    }, 250);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="lufs" title={pl.mixer.hints['lufs']}>
      <span className="lufs__title">{pl.mixer.lufs}</span>
      <span>{pl.mixer.lufsM}</span>
      <b>{fmtLufs(v.m)}</b>
      <span>{pl.mixer.lufsS}</span>
      <b>{fmtLufs(v.s)}</b>
      <span>{pl.mixer.lufsI}</span>
      <b>{fmtLufs(v.i)}</b>
    </div>
  );
}

function MasterStrip({ clipping }: { clipping: boolean }) {
  const m = useProject((s) => s.doc.mixer.master);
  const dispatch = useProject((s) => s.dispatch);
  const seal = useProject((s) => s.sealHistory);
  const knob = (id: 'low' | 'mid' | 'high' | 'glue' | 'clip', label: string, min: number, max: number, def: number, unit: string, bipolar = false) => (
    <Knob
      size="sm"
      showValue={false}
      label={label}
      title={KNOB_HINT[id] ?? label}
      value={m[id]}
      defaultValue={def}
      min={min}
      max={max}
      unit={unit}
      {...(bipolar ? { bipolar: true } : {})}
      onChange={(v) => dispatch(setMasterMix({ [id]: v }, `master:${id}`))}
      onCommit={seal}
    />
  );
  return (
    <StripShell
      className={`strip--master${clipping ? ' is-clip' : ''}`}
      meterId={MASTER_METER}
      title={
        <>
          <span className="strip__title">{pl.mixer.master}</span>
          <span className="strip__ceiling" title={pl.mixer.hints['ceiling']}>
            {pl.mixer.ceiling}
          </span>
        </>
      }
      fader={<Fader label={`${pl.mixer.fader}: ${pl.mixer.master}`} db={m.volume} defaultDb={-2} height={FADER_H} onChange={(v) => dispatch(setMasterMix({ volume: v }, 'master:vol'))} onCommit={seal} />}
      footer={<LufsReadout />}
    >
      {knob('low', pl.mixer.low, -12, 12, 0, 'dB', true)}
      {knob('mid', pl.mixer.mid, -12, 12, 0, 'dB', true)}
      {knob('high', pl.mixer.high, -12, 12, 0, 'dB', true)}
      {knob('glue', pl.mixer.glue, 0, 1, 0.25, '%')}
      {knob('clip', pl.mixer.clip, 0, 6, 1, 'dB')}
    </StripShell>
  );
}

/** Które paski przesterowują teraz (odświeżane kilka razy na sekundę). */
function useClipping(): { ids: Set<string>; masterGr: number } {
  const [state, setState] = useState<{ ids: Set<string>; masterGr: number }>({ ids: new Set(), masterGr: 0 });
  useEffect(() => {
    const t = setInterval(() => {
      const now = performance.now();
      const ids = new Set<string>();
      for (const [id, m] of meterBus) if (now - m.clipAt < 1500) ids.add(id);
      const masterGr = meterBus.get(MASTER_METER)?.gr ?? 0;
      setState((prev) => {
        const same = prev.ids.size === ids.size && [...ids].every((i) => prev.ids.has(i)) && Math.abs(prev.masterGr - masterGr) < 1;
        return same ? prev : { ids, masterGr };
      });
    }, 300);
    return () => clearInterval(t);
  }, []);
  return state;
}

export function MixerPanel() {
  const channels = useProject((s) => s.doc.channels);
  const toggleMaximize = useProject((s) => s.toggleMaximize);
  const { ids: clipping, masterGr } = useClipping();
  const ordered = GROUP_IDS.flatMap((g) => channels.filter((c) => c.group === g));

  const firstClip = ordered.find((c) => clipping.has(c.id));
  const clipGroup = GROUP_IDS.find((g) => clipping.has(busMeterId(g)));
  const hint = firstClip
    ? pl.mixer.clipChannel(firstClip.name)
    : clipGroup
      ? pl.mixer.clipGroup(pl.mixer.groups[clipGroup]!)
      : masterGr > 6
        ? pl.mixer.masterHot(masterGr)
        : null;

  return (
    <div className="mixer">
      <div className="mixer__toolbar">
        <button type="button" className="button button--ghost" title={pl.mixer.maximizeHint} onClick={() => toggleMaximize('mixer')}>
          ⤢ {pl.mixer.maximize}
        </button>
        {hint && (
          <div className="mixer__hint" role="status">
            ⚠ {hint}
          </div>
        )}
      </div>
      <div className="mixer__scroll">
        <div className="mixer__row">
          {ordered.length === 0 && <p className="mixer__empty">{pl.mixer.empty}</p>}
          {GROUP_IDS.map((g) => {
            const list = ordered.filter((c) => c.group === g);
            if (!list.length) return null;
            return (
              <div key={g} className="mixer__section">
                <div className="mixer__section-title">{pl.mixer.groups[g]}</div>
                <div className="mixer__strips">
                  {list.map((ch) => (
                    <ChannelStrip key={ch.id} ch={ch} clipping={clipping.has(ch.id)} />
                  ))}
                </div>
              </div>
            );
          })}
          <div className="mixer__section mixer__section--buses">
            <div className="mixer__section-title">{pl.mixer.group}</div>
            <div className="mixer__strips">
              {GROUP_IDS.map((g) => (
                <GroupStrip key={g} g={g} clipping={clipping.has(busMeterId(g))} />
              ))}
            </div>
          </div>
          <div className="mixer__section">
            <div className="mixer__section-title">{pl.mixer.returns}</div>
            <div className="mixer__strips">
              <FxStrip which="reverb" />
              <FxStrip which="delay" />
            </div>
          </div>
          <div className="mixer__section">
            <div className="mixer__section-title">&nbsp;</div>
            <div className="mixer__strips">
              <MasterStrip clipping={clipping.has(MASTER_METER)} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

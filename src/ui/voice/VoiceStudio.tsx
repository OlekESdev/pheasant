import { useEffect, useRef, type ReactNode } from 'react';
import { pl } from '../../locale/pl';
import { useProject } from '../../project/store';
import { moveFx, setClipGain, setVoiceSettings, setVoiceVolume } from '../../voice/commands';
import { closeMic, exportVoice, micMeter, openMic, playhead, record, refreshDevices, setPrefs, startPlayback, stop, useStudio, voiceOf, wireStudio } from '../../voice/studio';
import { fullOrder, TUNE_PRESETS, VOICE_PRESETS, type FxId, type PresetId, type ScaleMode, type TunePresetId, type VoiceSettings } from '../../voice/types';
import { Knob } from '../controls/Knob';
import { deleteSelected, splitSelected, Waveform } from './Waveform';

type Group = Exclude<keyof VoiceSettings, 'order' | 'bypass'>;

const seal = () => useProject.getState().sealHistory();

function useVoiceSettings() {
  const settings = useProject((s) => voiceOf(s.doc).settings);
  const dispatch = useProject((s) => s.dispatch);
  const set = <K extends Group>(group: K, patch: Partial<VoiceSettings[K]>, key?: string) =>
    dispatch(setVoiceSettings((s) => ({ ...s, [group]: { ...s[group], ...patch } }), pl.panels.voice.title, key ? `voice-${group}-${key}` : undefined));
  return { settings, set };
}

function Toggle({ on, label, title, onChange }: { on: boolean; label: string; title?: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className={`voice__toggle${on ? ' is-on' : ''}`} aria-pressed={on} title={title ?? label} onClick={() => onChange(!on)}>
      <span className="voice__led" aria-hidden />
      {label}
    </button>
  );
}

const CREATIVE: readonly FxId[] = ['sat', 'filter', 'lofi', 'chorus', 'double', 'phaser'];

function Card({ title, hint, children, right, tour }: { title: string; hint?: string; children: ReactNode; right?: ReactNode; tour?: string }) {
  return (
    <section className="voice__card" title={hint} data-tour={tour}>
      <header className="voice__card-head">
        <h3>{title}</h3>
        {right}
      </header>
      {children}
    </section>
  );
}

function MicMeter() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const el = ref.current;
      if (el) {
        const db = micMeter.peak > 0 ? 20 * Math.log10(micMeter.peak) : -60;
        const norm = Math.max(0, Math.min(1, (db + 60) / 60));
        el.style.setProperty('--level', String(norm));
        el.classList.toggle('is-clip', performance.now() - micMeter.clipAt < 1500);
        micMeter.peak *= 0.92;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div ref={ref} className="voice__meter" role="meter" aria-label={pl.voice.level} title={pl.voice.gainHint}>
      <span className="voice__meter-bar" />
      <span className="voice__meter-clip">{pl.voice.clip}</span>
    </div>
  );
}

function fmtTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0').replace('.', ',')}`;
}

function TimeDisplay() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (ref.current) ref.current.textContent = fmtTime(playhead());
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <span ref={ref} className="voice__time" />;
}

function InputBar() {
  const st = useStudio();
  const micOn = st.mic === 'on';
  return (
    <div className="voice__bar">
      <div className="voice__group">
        <select className="voice__select" aria-label={pl.voice.mic} value={st.deviceId} onChange={(e) => setPrefs({ deviceId: e.target.value })} onFocus={() => void refreshDevices()}>
          <option value="">{pl.voice.micDefault}</option>
          {st.devices
            .filter((d) => d.id && d.id !== 'default')
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
        </select>
        <button type="button" className={`button${micOn ? ' button--on' : ''}`} onClick={() => (micOn ? closeMic() : void openMic())} disabled={st.mic === 'asking' || st.recording}>
          {st.mic === 'asking' ? pl.voice.micAsking : micOn ? pl.voice.micOff : pl.voice.micOn}
        </button>
        <Knob size="sm" label={pl.voice.gain} title={pl.voice.gainHint} value={st.inputGain} defaultValue={0} min={-24} max={24} unit="dB" bipolar onChange={(v) => setPrefs({ inputGain: v })} />
        <MicMeter />
        <Toggle on={st.monitor} label={pl.voice.monitor} title={pl.voice.monitorHint} onChange={(v) => setPrefs({ monitor: v })} />
        <Toggle on={st.withBeat} label={pl.voice.withBeat} title={pl.voice.withBeatHint} onChange={(v) => setPrefs({ withBeat: v })} />
        <label className="voice__latency" title={pl.voice.latencyHint}>
          {pl.voice.latency}
          <input type="number" min={-200} max={200} step={1} value={st.latencyMs} onChange={(e) => setPrefs({ latencyMs: Math.max(-200, Math.min(200, Number(e.target.value) || 0)) })} />
        </label>
      </div>
      {(st.mic === 'denied' || st.mic === 'error') && <div className="voice__warn">{st.mic === 'denied' ? pl.voice.micDenied : pl.voice.micError}</div>}
    </div>
  );
}

function TransportBar() {
  const st = useStudio();
  const settings = useProject((s) => voiceOf(s.doc).settings);
  const dispatch = useProject((s) => s.dispatch);
  const canUndo = useProject((s) => s.history.past.length > 0);
  const canRedo = useProject((s) => s.history.future.length > 0);
  const busy = st.playing || st.recording;
  return (
    <div className="voice__bar voice__bar--transport">
      <div className="voice__group">
        <button type="button" className={`voice__rec${st.recording ? ' is-on' : ''}`} title={pl.voice.record} aria-pressed={st.recording} onClick={() => void (st.recording ? stop() : record())}>
          <span aria-hidden>●</span>
        </button>
        <button type="button" className={`button button--icon${st.playing ? ' button--on' : ''}`} title={pl.voice.play} disabled={st.recording} onClick={() => startPlayback()}>
          ▶
        </button>
        <button type="button" className="button button--icon" title={pl.voice.stop} disabled={!busy} onClick={() => void stop()}>
          ■
        </button>
        <button type="button" className={`button button--icon${st.loop ? ' button--on' : ''}`} title={pl.voice.loopHint} aria-pressed={st.loop} onClick={() => useStudio.setState({ loop: !st.loop })}>
          ⟲
        </button>
        <TimeDisplay />
      </div>
      <div className="voice__group">
        <button type="button" className="button button--icon button--ghost" title={pl.voice.undo} disabled={!canUndo || st.recording} onClick={() => useProject.getState().undo()}>
          ↶
        </button>
        <button type="button" className="button button--icon button--ghost" title={pl.voice.redo} disabled={!canRedo || st.recording} onClick={() => useProject.getState().redo()}>
          ↷
        </button>
        <button type="button" className="button" title={pl.voice.splitHint} onClick={splitSelected}>
          {pl.voice.split}
        </button>
        <button type="button" className="button button--danger" disabled={!st.selected} onClick={deleteSelected}>
          {pl.voice.del}
        </button>
        <ClipGain />
      </div>
      <div className="voice__group">
        <button
          type="button"
          className={`voice__ab${settings.bypass ? ' is-b' : ''}`}
          title={pl.voice.abHint}
          aria-pressed={settings.bypass}
          onClick={() => dispatch(setVoiceSettings((s) => ({ ...s, bypass: !s.bypass }), pl.voice.ab))}
        >
          {settings.bypass ? pl.voice.abOn : pl.voice.abOff}
        </button>
        <span className={`voice__status is-${st.render}`}>{pl.voice.render[st.render]}</span>
      </div>
    </div>
  );
}

function ClipGain() {
  const selected = useStudio((s) => s.selected);
  const clip = useProject((s) => voiceOf(s.doc).clips.find((c) => c.id === selected));
  const dispatch = useProject((s) => s.dispatch);
  if (!clip) return null;
  return <Knob size="sm" label={pl.voice.clipGain} value={clip.gain} defaultValue={0} min={-24} max={12} unit="dB" bipolar onChange={(v) => dispatch(setClipGain(clip.id, v))} onCommit={seal} />;
}

function CleanupCard() {
  const { settings: s, set } = useVoiceSettings();
  return (
    <Card title={pl.voice.cleanup} tour="voice-cleanup">
      <div className="voice__row" title={pl.voice.denoiseHint}>
        <Toggle on={s.denoise.on} label={pl.voice.denoise} title={pl.voice.denoiseHint} onChange={(on) => set('denoise', { on })} />
        <Knob size="sm" label={pl.voice.amount} value={s.denoise.amount} defaultValue={0.6} min={0} max={1} unit="%" onChange={(v) => set('denoise', { amount: v }, 'amount')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.sensitivity} value={s.denoise.sensitivity} defaultValue={0.5} min={0} max={1} unit="%" onChange={(v) => set('denoise', { sensitivity: v }, 'sens')} onCommit={seal} />
      </div>
      <div className="voice__row" title={pl.voice.gateHint}>
        <Toggle on={s.gate.on} label={pl.voice.gate} title={pl.voice.gateHint} onChange={(on) => set('gate', { on })} />
        <Knob size="sm" label={pl.voice.threshold} value={s.gate.threshold} defaultValue={-45} min={-80} max={0} unit="dB" onChange={(v) => set('gate', { threshold: v }, 'thr')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.ratio} value={s.gate.ratio} defaultValue={4} min={1} max={50} curve="log" unit="" onChange={(v) => set('gate', { ratio: v }, 'ratio')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.range} value={s.gate.range} defaultValue={30} min={0} max={80} unit="dB" onChange={(v) => set('gate', { range: v }, 'range')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.attack} value={s.gate.attack} defaultValue={2} min={0.1} max={50} curve="log" unit="ms" onChange={(v) => set('gate', { attack: v }, 'atk')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.release} value={s.gate.release} defaultValue={120} min={5} max={1000} curve="log" unit="ms" onChange={(v) => set('gate', { release: v }, 'rel')} onCommit={seal} />
      </div>
    </Card>
  );
}

function TuneCard() {
  const { settings: s, set } = useVoiceSettings();
  const key = useProject((st) => st.doc.key);
  return (
    <Card
      tour="voice-tune"
      title={pl.voice.tune}
      hint={pl.voice.tuneHint}
      right={
        <span className="voice__row">
          <select
            className="voice__select"
            aria-label={pl.voice.tunePresetPick}
            value=""
            onChange={(e) => {
              const id = e.target.value as TunePresetId;
              if (id in TUNE_PRESETS) set('tune', TUNE_PRESETS[id]);
            }}
          >
            <option value="">{pl.voice.tunePresetPick}</option>
            {(Object.keys(TUNE_PRESETS) as TunePresetId[]).map((id) => (
              <option key={id} value={id}>
                {pl.voice.tunePresetNames[id]}
              </option>
            ))}
          </select>
          <Toggle on={s.tune.on} label={pl.voice.tuneOn} title={pl.voice.tuneHint} onChange={(on) => set('tune', { on })} />
        </span>
      }
    >
      <div className="voice__row">
        <label className="voice__field">
          {pl.voice.key}
          <select className="voice__select" value={s.tune.root} onChange={(e) => set('tune', { root: Number(e.target.value) })}>
            {pl.noteNames.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="voice__field">
          {pl.voice.scale}
          <select className="voice__select" value={s.tune.mode} onChange={(e) => set('tune', { mode: e.target.value as ScaleMode })}>
            {(['minor', 'major', 'chromatic'] as const).map((m) => (
              <option key={m} value={m}>
                {pl.voice.scales[m]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button button--ghost" onClick={() => set('tune', { root: key.root, mode: key.mode })}>
          {pl.voice.keyFromProject} ({pl.noteNames[key.root]} {pl.keyModes[key.mode]})
        </button>
      </div>
      <div className="voice__row">
        <Knob size="sm" label={pl.voice.speed} value={s.tune.speed} defaultValue={40} min={0} max={400} unit="ms" onChange={(v) => set('tune', { speed: v }, 'speed')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.humanize} value={s.tune.humanize} defaultValue={0.3} min={0} max={1} unit="%" onChange={(v) => set('tune', { humanize: v }, 'hum')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.formant} value={s.tune.formant} defaultValue={0} min={-6} max={6} unit="st" bipolar onChange={(v) => set('tune', { formant: Math.round(v * 2) / 2 }, 'formant')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.shift} value={s.tune.shift} defaultValue={0} min={-12} max={12} unit="st" bipolar onChange={(v) => set('tune', { shift: Math.round(v) }, 'shift')} onCommit={seal} />
      </div>
    </Card>
  );
}

function FxKnobs({ id }: { id: FxId }) {
  const { settings: s, set } = useVoiceSettings();
  switch (id) {
    case 'eq':
      return (
        <>
          <Knob size="sm" label={pl.voice.hpf} value={s.eq.hpf} defaultValue={90} min={20} max={400} curve="log" unit="Hz" onChange={(v) => set('eq', { hpf: v }, 'hpf')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.mid} value={s.eq.mid} defaultValue={0} min={-12} max={12} unit="dB" bipolar onChange={(v) => set('eq', { mid: v }, 'mid')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.midFreq} value={s.eq.midFreq} defaultValue={400} min={150} max={3000} curve="log" unit="Hz" onChange={(v) => set('eq', { midFreq: v }, 'midf')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.presence} value={s.eq.presence} defaultValue={2} min={-12} max={12} unit="dB" bipolar onChange={(v) => set('eq', { presence: v }, 'pres')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.air} value={s.eq.air} defaultValue={2} min={-12} max={12} unit="dB" bipolar onChange={(v) => set('eq', { air: v }, 'air')} onCommit={seal} />
        </>
      );
    case 'comp':
      return (
        <>
          <Knob size="sm" label={pl.voice.threshold} value={s.comp.threshold} defaultValue={-20} min={-60} max={0} unit="dB" onChange={(v) => set('comp', { threshold: v }, 'thr')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.ratio} value={s.comp.ratio} defaultValue={3} min={1} max={20} curve="log" unit="" onChange={(v) => set('comp', { ratio: v }, 'ratio')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.attack} value={s.comp.attack} defaultValue={8} min={0.1} max={100} curve="log" unit="ms" onChange={(v) => set('comp', { attack: v }, 'atk')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.release} value={s.comp.release} defaultValue={120} min={10} max={1000} curve="log" unit="ms" onChange={(v) => set('comp', { release: v }, 'rel')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.makeup} value={s.comp.makeup} defaultValue={4} min={0} max={24} unit="dB" onChange={(v) => set('comp', { makeup: v }, 'mk')} onCommit={seal} />
        </>
      );
    case 'deess':
      return (
        <>
          <Knob size="sm" label={pl.voice.freq} value={s.deess.freq} defaultValue={6500} min={3000} max={10000} curve="log" unit="Hz" onChange={(v) => set('deess', { freq: v }, 'freq')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.threshold} value={s.deess.threshold} defaultValue={-30} min={-60} max={0} unit="dB" onChange={(v) => set('deess', { threshold: v }, 'thr')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.amount} value={s.deess.amount} defaultValue={0.6} min={0} max={1} unit="%" onChange={(v) => set('deess', { amount: v }, 'amt')} onCommit={seal} />
        </>
      );
    case 'reverb':
      return (
        <>
          <Knob size="sm" label={pl.voice.mix} value={s.reverb.mix} defaultValue={0.18} min={0} max={1} unit="%" onChange={(v) => set('reverb', { mix: v }, 'mix')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.size} value={s.reverb.size} defaultValue={0.5} min={0} max={1} unit="%" onChange={(v) => set('reverb', { size: v }, 'size')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.damp} value={s.reverb.damp} defaultValue={0.5} min={0} max={1} unit="%" onChange={(v) => set('reverb', { damp: v }, 'damp')} onCommit={seal} />
        </>
      );
    case 'delay':
      return (
        <>
          <Knob size="sm" label={pl.voice.mix} value={s.delay.mix} defaultValue={0.15} min={0} max={1} unit="%" onChange={(v) => set('delay', { mix: v }, 'mix')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.time} value={s.delay.time} defaultValue={0.25} min={0.02} max={2} curve="log" unit="s" onChange={(v) => set('delay', { time: v }, 'time')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.feedback} value={s.delay.feedback} defaultValue={0.3} min={0} max={0.9} unit="%" onChange={(v) => set('delay', { feedback: v }, 'fb')} onCommit={seal} />
        </>
      );
    case 'sat':
      return (
        <>
          <Knob size="sm" label={pl.voice.drive} value={s.sat.drive} defaultValue={8} min={0} max={30} unit="dB" onChange={(v) => set('sat', { drive: v }, 'drive')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.tone} value={s.sat.tone} defaultValue={6000} min={800} max={16000} curve="log" unit="Hz" onChange={(v) => set('sat', { tone: v }, 'tone')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.mix} value={s.sat.mix} defaultValue={0.5} min={0} max={1} unit="%" onChange={(v) => set('sat', { mix: v }, 'smix')} onCommit={seal} />
        </>
      );
    case 'filter':
      return (
        <>
          <div className="segment segment--sm" role="radiogroup" aria-label={pl.voice.filterMode}>
            {[0, 1, 2].map((m) => (
              <button key={m} type="button" role="radio" aria-checked={s.filter.mode === m} className={`segment__item${s.filter.mode === m ? ' is-active' : ''}`} title={pl.voice.filterModeHints[m]} onClick={() => set('filter', { mode: m })}>
                {pl.voice.filterModes[m]}
              </button>
            ))}
          </div>
          <Knob size="sm" label={pl.voice.freq} value={s.filter.freq} defaultValue={1500} min={80} max={16000} curve="log" unit="Hz" onChange={(v) => set('filter', { freq: v }, 'ffreq')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.reso} value={s.filter.reso} defaultValue={1.2} min={0.3} max={10} curve="log" unit="" onChange={(v) => set('filter', { reso: v }, 'freso')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.mix} value={s.filter.mix} defaultValue={1} min={0} max={1} unit="%" onChange={(v) => set('filter', { mix: v }, 'fmix')} onCommit={seal} />
        </>
      );
    case 'lofi':
      return (
        <>
          <Knob size="sm" label={pl.voice.bits} value={s.lofi.bits} defaultValue={10} min={3} max={16} unit="bit" onChange={(v) => set('lofi', { bits: Math.round(v) }, 'bits')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.rate} value={s.lofi.rate} defaultValue={12000} min={1000} max={44100} curve="log" unit="Hz" onChange={(v) => set('lofi', { rate: v }, 'rate')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.mix} value={s.lofi.mix} defaultValue={0.6} min={0} max={1} unit="%" onChange={(v) => set('lofi', { mix: v }, 'lmix')} onCommit={seal} />
        </>
      );
    case 'chorus':
      return (
        <>
          <Knob size="sm" label={pl.voice.rate2} value={s.chorus.rate} defaultValue={0.8} min={0.05} max={6} curve="log" unit="Hz" onChange={(v) => set('chorus', { rate: v }, 'crate')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.depth} value={s.chorus.depth} defaultValue={3} min={0.2} max={10} unit="ms" onChange={(v) => set('chorus', { depth: v }, 'cdepth')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.mix} value={s.chorus.mix} defaultValue={0.4} min={0} max={1} unit="%" onChange={(v) => set('chorus', { mix: v }, 'cmix')} onCommit={seal} />
        </>
      );
    case 'double':
      return (
        <>
          <Knob size="sm" label={pl.voice.width} value={s.double.width} defaultValue={0.7} min={0} max={1} unit="%" onChange={(v) => set('double', { width: v }, 'dwidth')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.mix} value={s.double.mix} defaultValue={0.5} min={0} max={1} unit="%" onChange={(v) => set('double', { mix: v }, 'dmix')} onCommit={seal} />
        </>
      );
    case 'phaser':
      return (
        <>
          <Knob size="sm" label={pl.voice.rate2} value={s.phaser.rate} defaultValue={0.4} min={0.05} max={5} curve="log" unit="Hz" onChange={(v) => set('phaser', { rate: v }, 'prate')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.depth} value={s.phaser.depth} defaultValue={0.7} min={0} max={1} unit="%" onChange={(v) => set('phaser', { depth: v }, 'pdepth')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.feedback} value={s.phaser.feedback} defaultValue={0.5} min={0} max={0.9} unit="%" onChange={(v) => set('phaser', { feedback: v }, 'pfb')} onCommit={seal} />
          <Knob size="sm" label={pl.voice.mix} value={s.phaser.mix} defaultValue={0.5} min={0} max={1} unit="%" onChange={(v) => set('phaser', { mix: v }, 'pmix')} onCommit={seal} />
        </>
      );
  }
}

function RackCard() {
  const { settings: s, set } = useVoiceSettings();
  const dispatch = useProject((st) => st.dispatch);
  const preset = (
    <select
      className="voice__select"
      aria-label={pl.voice.presets}
      value=""
      onChange={(e) => {
        const id = e.target.value as PresetId;
        if (id in VOICE_PRESETS) dispatch(setVoiceSettings((cur) => VOICE_PRESETS[id](cur), `${pl.voice.presets}: ${pl.voice.presetNames[id]}`));
      }}
    >
      <option value="">{pl.voice.presetPick}</option>
      {(pl.voice.presetOrder as readonly string[] as readonly PresetId[]).map((id) => (
        <option key={id} value={id}>
          {pl.voice.presetNames[id]}
        </option>
      ))}
    </select>
  );
  const order = fullOrder(s.order);
  return (
    <Card title={pl.voice.rack} hint={pl.voice.rackHint} right={preset} tour="voice-rack">
      <ol className="voice__rack">
        {order.map((id, i) => (
          <li key={id} className={`voice__fx${s[id].on ? '' : ' is-off'}${CREATIVE.includes(id) ? ' is-creative' : ''}`} title={pl.voice.fxHints[id]} data-fx={id}>
            <div className="voice__fx-head">
              <Toggle on={s[id].on} label={pl.voice.fx[id]!} onChange={(on) => set(id, { on })} />
              {CREATIVE.includes(id) && <span className="voice__fx-badge">{pl.voice.creative}</span>}
              <span className="voice__fx-move">
                <button type="button" className="button button--icon button--ghost" title={pl.voice.moveUp} disabled={i === 0} onClick={() => dispatch(moveFx(id, -1))}>
                  ↑
                </button>
                <button type="button" className="button button--icon button--ghost" title={pl.voice.moveDown} disabled={i === order.length - 1} onClick={() => dispatch(moveFx(id, 1))}>
                  ↓
                </button>
              </span>
            </div>
            <div className="voice__row">
              <FxKnobs id={id} />
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function OutputCard() {
  const { settings: s, set } = useVoiceSettings();
  const volume = useProject((st) => voiceOf(st.doc).volume);
  const dispatch = useProject((st) => st.dispatch);
  const { exporting, message } = useStudio();
  const withBeat = useRef(false);
  const exportWith = (fmt: 'wav' | 'ogg') => void exportVoice(fmt, withBeat.current);
  return (
    <Card title={pl.voice.output} tour="voice-output">
      <div className="voice__row">
        <Toggle on={s.out.limiter} label={pl.voice.limiter} title={pl.voice.limiterHint} onChange={(limiter) => set('out', { limiter })} />
        <Knob size="sm" label={pl.voice.ceiling} value={s.out.ceiling} defaultValue={-1} min={-12} max={0} unit="dB" onChange={(v) => set('out', { ceiling: v }, 'ceil')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.outGain} value={s.out.gain} defaultValue={0} min={-24} max={24} unit="dB" bipolar onChange={(v) => set('out', { gain: v }, 'gain')} onCommit={seal} />
        <Knob size="sm" label={pl.voice.volume} title={pl.voice.volumeHint} value={volume} defaultValue={0} min={-40} max={12} unit="dB" onChange={(v) => dispatch(setVoiceVolume(v))} onCommit={seal} />
      </div>
      <h4 className="voice__subtitle" title={pl.voice.exportHint}>
        {pl.voice.exportTitle}
      </h4>
      <div className="voice__row">
        <label className="voice__check">
          <input type="checkbox" defaultChecked={false} onChange={(e) => (withBeat.current = e.target.checked)} />
          {pl.voice.exportWithBeat}
        </label>
        <button type="button" className="button button--primary" disabled={exporting} onClick={() => exportWith('wav')}>
          {exporting ? pl.voice.exporting : pl.voice.exportWav}
        </button>
        <button type="button" className="button" disabled={exporting} onClick={() => exportWith('ogg')} title={pl.voice.exportHint}>
          {pl.voice.exportOgg}
        </button>
      </div>
      {message && (
        <div className={`voice__msg${message.ok ? '' : ' is-error'}`}>
          {message.text}
          {message.file && (
            <button type="button" className="button button--ghost" onClick={() => void window.beatmaker?.exports.showItem(message.file!)}>
              {pl.voice.showFile}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

export function VoiceStudio() {
  useEffect(() => {
    wireStudio();
    void refreshDevices();
  }, []);
  return (
    <div className="voice">
      <InputBar />
      <TransportBar />
      <Waveform />
      <div className="voice__cards">
        <CleanupCard />
        <TuneCard />
        <RackCard />
        <OutputCard />
      </div>
    </div>
  );
}

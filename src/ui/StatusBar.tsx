import { pl } from '../locale/pl';
import { useProject } from '../project/store';

export function StatusBar() {
  const name = useProject((s) => s.doc.name);
  const bpm = useProject((s) => s.doc.bpm);
  const key = useProject((s) => s.doc.key);
  const engine = useProject((s) => s.engine);
  const fileStatus = useProject((s) => s.fileStatus);
  const projectName = useProject((s) => s.projectName);

  const audio =
    engine.state === 'running'
      ? pl.status.audioOk(engine.sampleRate, engine.latencyMs)
      : engine.state === 'error'
        ? pl.status.audioError
        : engine.state === 'suspended'
          ? pl.status.audioSuspended
          : pl.status.audioStarting;
  const ok = engine.state === 'running' && engine.lateEvents === 0;

  return (
    <footer className="statusbar">
      <span>{projectName ?? name}</span>
      <span>{String(bpm).replace('.', ',')} BPM</span>
      <span>
        {pl.noteNames[key.root]} {pl.keyModes[key.mode]}
      </span>
      {fileStatus && <span className={fileStatus.error ? 'statusbar__warn' : 'statusbar__file'}>{fileStatus.text}</span>}
      <span className="statusbar__spacer" />
      <span className={`statusbar__dot${ok ? '' : engine.state === 'error' || engine.lateEvents > 0 ? ' is-bad' : ' is-wait'}`} aria-hidden="true" />
      <span className="statusbar__audio">{audio}</span>
      {engine.lateEvents > 0 && <span className="statusbar__warn">{pl.status.late(engine.lateEvents)}</span>}
      <span>{pl.app.offline}</span>
      <span>{pl.app.stage}</span>
    </footer>
  );
}

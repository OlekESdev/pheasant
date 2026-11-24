import { pl } from '../locale/pl';
import { useProject } from '../project/store';

export function StatusBar() {
  const name = useProject((s) => s.name);
  const bpm = useProject((s) => s.bpm);
  return (
    <footer className="statusbar">
      <span>{name}</span>
      <span>{bpm} BPM</span>
      <span className="statusbar__spacer" />
      <span className="statusbar__dot" aria-hidden="true" />
      <span>{pl.app.offline}</span>
      <span>{pl.app.stage}</span>
    </footer>
  );
}

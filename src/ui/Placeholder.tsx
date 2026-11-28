import { pl } from '../locale/pl';
import type { PanelId } from './panels';

const ICONS: Record<PanelId, string> = {
  browser: '♪',
  sequencer: '▦',
  pianoRoll: '♫',
  playlist: '☰',
  mixer: '⫶',
  voice: '🎙',
  beats: '♫',
};

export function Placeholder({ panelId }: { panelId: PanelId }) {
  const panel = pl.panels[panelId];
  return (
    <div className="placeholder">
      <div className="placeholder__icon" aria-hidden="true">
        {ICONS[panelId]}
      </div>
      <h2 className="placeholder__title">{panel.title}</h2>
      <p className="placeholder__text">{panel.body}</p>
      <span className="placeholder__badge">{pl.placeholder.comingInStage(panel.stage)}</span>
    </div>
  );
}

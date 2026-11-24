import { pl } from '../locale/pl';
import { useProject, type WorkspaceId } from '../project/store';
import logoMark from './logo-mark.png';
import { FileMenu } from './file/FileMenu';
import { Transport } from './transport/Transport';

const WORKSPACES: { id: WorkspaceId; label: string }[] = [
  { id: 'compose', label: pl.topbar.compose },
  { id: 'arrange', label: pl.topbar.arrange },
  { id: 'mix', label: pl.topbar.mix },
];

export function TopBar() {
  const workspace = useProject((s) => s.workspace);
  const requestLayoutReset = useProject((s) => s.requestLayoutReset);

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <img className="topbar__logo" src={logoMark} alt="" aria-hidden="true" />
        {pl.app.name}
      </div>

      <FileMenu />

      <nav className="segment" aria-label={pl.topbar.workspaces}>
        {WORKSPACES.map((w) => (
          <button
            key={w.id}
            type="button"
            className={`segment__item${w.id === workspace ? ' is-active' : ''}`}
            aria-pressed={w.id === workspace}
            disabled={w.id !== workspace}
            title={w.id === workspace ? undefined : pl.topbar.comingSoon}
          >
            {w.label}
          </button>
        ))}
      </nav>

      <Transport />

      <div className="topbar__actions">
        <button type="button" className="button" title={pl.topbar.resetLayoutHint} onClick={requestLayoutReset}>
          {pl.topbar.resetLayout}
        </button>
      </div>
    </header>
  );
}

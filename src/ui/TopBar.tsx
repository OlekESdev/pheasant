import { pl } from '../locale/pl';
import { useProject, type WorkspaceId } from '../project/store';
import logoMark from './logo-mark.png';
import { useDialogs } from './file/dialogs';
import { FileMenu } from './file/FileMenu';
import { Transport } from './transport/Transport';
import { HelpMenu } from './tutorial/HelpMenu';

const WORKSPACES: { id: WorkspaceId; label: string; hint: string }[] = [
  { id: 'compose', label: pl.topbar.compose, hint: pl.topbar.composeHint },
  { id: 'arrange', label: pl.topbar.arrange, hint: pl.topbar.arrangeHint },
  { id: 'mix', label: pl.topbar.mix, hint: pl.topbar.mixHint },
  { id: 'vocal', label: pl.topbar.vocal, hint: pl.topbar.vocalHint },
];

export function TopBar() {
  const workspace = useProject((s) => s.workspace);
  const setWorkspace = useProject((s) => s.setWorkspace);
  const requestLayoutReset = useProject((s) => s.requestLayoutReset);
  const drawer = useDialogs((s) => s.drawer);
  const toggleDrawer = useDialogs((s) => s.toggleDrawer);
  const showDialog = useDialogs((s) => s.show);

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <img className="topbar__logo" src={logoMark} alt="" aria-hidden="true" />
        <span className="topbar__name">{pl.app.name}</span>
      </div>

      <FileMenu />

      <nav className="segment" data-tour="workspaces" aria-label={pl.topbar.workspaces}>
        {WORKSPACES.map((w) => (
          <button
            key={w.id}
            type="button"
            className={`segment__item${w.id === workspace ? ' is-active' : ''}`}
            aria-pressed={w.id === workspace}
            title={w.hint}
            onClick={() => setWorkspace(w.id)}
          >
            {w.label}
          </button>
        ))}
      </nav>

      <Transport />

      <div className="topbar__actions">
        <button type="button" data-tour="palette" className="button button--ghost button--icon" title={pl.topbar.paletteHint} aria-label={pl.topbar.palette} onClick={() => showDialog('palette')}>
          ⌕
        </button>
        <button type="button" data-tour="layout" className="button button--ghost" title={pl.topbar.resetLayoutHint} onClick={requestLayoutReset}>
          {pl.topbar.resetLayout}
        </button>
        <HelpMenu />
        <button type="button" data-tour="settings" className={`button${drawer ? ' button--on' : ''}`} aria-pressed={drawer} title={pl.topbar.settingsHint} onClick={() => toggleDrawer()}>
          ⚙ {pl.topbar.settings}
        </button>
      </div>
    </header>
  );
}

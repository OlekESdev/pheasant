import { pl } from '../../locale/pl';
import { useDialogs } from '../file/dialogs';
import { HotkeyEditor } from './HotkeyEditor';
import { LanguagePicker } from './LanguagePicker';
import { ThemeEditor } from './ThemeEditor';

/** Panel ustawień z prawej strony (nie zasłania programu, więc zmiany motywu widać od razu). */
export function SettingsDrawer() {
  const open = useDialogs((s) => s.drawer);
  const toggle = useDialogs((s) => s.toggleDrawer);
  const tab = useDialogs((s) => s.drawerTab);
  const setTab = useDialogs((s) => s.setDrawerTab);
  if (!open) return null;
  return (
    <aside className="drawer" aria-label={pl.settings.title}>
      <div className="drawer__head">
        <div className="segment" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'theme'} className={`segment__item${tab === 'theme' ? ' is-active' : ''}`} onClick={() => setTab('theme')}>
            {pl.settings.tabTheme}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'keys'} className={`segment__item${tab === 'keys' ? ' is-active' : ''}`} onClick={() => setTab('keys')}>
            {pl.settings.tabKeys}
          </button>
        </div>
        <button type="button" className="button button--ghost button--icon" title={pl.settings.close} aria-label={pl.settings.close} onClick={() => toggle(false)}>
          ×
        </button>
      </div>
      <div className="drawer__body">
        <LanguagePicker />
        {tab === 'theme' ? <ThemeEditor /> : <HotkeyEditor />}
      </div>
    </aside>
  );
}

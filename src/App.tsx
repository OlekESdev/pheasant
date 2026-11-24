import { DockArea } from './ui/DockArea';
import { FileDialogs } from './ui/file/FileDialogs';
import { SettingsDrawer } from './ui/settings/SettingsDrawer';
import { StatusBar } from './ui/StatusBar';
import { TopBar } from './ui/TopBar';

export function App() {
  return (
    <div className="app">
      <TopBar />
      <main className="app__main">
        <DockArea />
        <SettingsDrawer />
      </main>
      <StatusBar />
      <FileDialogs />
    </div>
  );
}

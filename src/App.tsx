import { DockArea } from './ui/DockArea';
import { FileDialogs } from './ui/file/FileDialogs';
import { StatusBar } from './ui/StatusBar';
import { TopBar } from './ui/TopBar';

export function App() {
  return (
    <div className="app">
      <TopBar />
      <main className="app__main">
        <DockArea />
      </main>
      <StatusBar />
      <FileDialogs />
    </div>
  );
}

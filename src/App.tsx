import { Coach } from './ui/coach/Coach';
import { DockArea } from './ui/DockArea';
import { FileDialogs } from './ui/file/FileDialogs';
import { SettingsDrawer } from './ui/settings/SettingsDrawer';
import { GlossaryTip } from './ui/tutorial/GlossaryPanel';
import { LessonOffer, TutorialOverlay, TutorialPill } from './ui/tutorial/TutorialOverlay';
import { StatusBar } from './ui/StatusBar';
import { TopBar } from './ui/TopBar';

export function App() {
  return (
    <div className="app">
      <TopBar />
      <Coach />
      <main className="app__main">
        <DockArea />
        <SettingsDrawer />
      </main>
      <StatusBar />
      <FileDialogs />
      <TutorialOverlay />
      <LessonOffer />
      <TutorialPill />
      <GlossaryTip />
    </div>
  );
}

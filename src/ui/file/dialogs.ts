import { create } from 'zustand';
import { saveProjectFile } from '../../project/files';
import { useProject } from '../../project/store';

export type DialogId = 'open' | 'saveAs' | 'export' | 'palette' | 'glossary' | 'cc0' | null;

export type DrawerTab = 'theme' | 'keys';

export const useDialogs = create<{
  open: DialogId;
  drawer: boolean;
  drawerTab: DrawerTab;
  show: (d: DialogId) => void;
  toggleDrawer: (v?: boolean, tab?: DrawerTab) => void;
  setDrawerTab: (t: DrawerTab) => void;
}>((set) => ({
  open: null,
  drawer: false,
  drawerTab: 'theme',
  show: (open) => set({ open }),
  toggleDrawer: (v, tab) => set((s) => ({ drawer: v ?? !s.drawer, ...(tab ? { drawerTab: tab } : {}) })),
  setDrawerTab: (drawerTab) => set({ drawerTab }),
}));

/** Zapisz (Ctrl+S): pod bieżącą nazwą, a jeśli projekt jej nie ma — okno „Zapisz jako”. */
export function saveCommand(): void {
  if (!window.beatmaker?.projects) return;
  if (useProject.getState().projectName) void saveProjectFile();
  else useDialogs.getState().show('saveAs');
}

import { create } from 'zustand';
import { saveProjectFile } from '../../project/files';
import { useProject } from '../../project/store';

export type DialogId = 'open' | 'saveAs' | 'export' | 'palette' | null;

export const useDialogs = create<{ open: DialogId; drawer: boolean; show: (d: DialogId) => void; toggleDrawer: (v?: boolean) => void }>((set) => ({
  open: null,
  drawer: false,
  show: (open) => set({ open }),
  toggleDrawer: (v) => set((s) => ({ drawer: v ?? !s.drawer })),
}));

/** Zapisz (Ctrl+S): pod bieżącą nazwą, a jeśli projekt jej nie ma — okno „Zapisz jako”. */
export function saveCommand(): void {
  if (!window.beatmaker?.projects) return;
  if (useProject.getState().projectName) void saveProjectFile();
  else useDialogs.getState().show('saveAs');
}

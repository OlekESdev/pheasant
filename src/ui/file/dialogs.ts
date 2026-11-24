import { create } from 'zustand';
import { saveProjectFile } from '../../project/files';
import { useProject } from '../../project/store';

export type DialogId = 'open' | 'saveAs' | 'export' | null;

export const useDialogs = create<{ open: DialogId; show: (d: DialogId) => void }>((set) => ({
  open: null,
  show: (open) => set({ open }),
}));

/** Zapisz (Ctrl+S): pod bieżącą nazwą, a jeśli projekt jej nie ma — okno „Zapisz jako”. */
export function saveCommand(): void {
  if (!window.beatmaker?.projects) return;
  if (useProject.getState().projectName) void saveProjectFile();
  else useDialogs.getState().show('saveAs');
}

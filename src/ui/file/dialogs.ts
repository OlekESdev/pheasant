import { create } from 'zustand';
import { isAutoNamed, saveProjectFile } from '../../project/files';
import { useProject } from '../../project/store';

export type DialogId = 'learn' | 'open' | 'saveAs' | 'export' | 'palette' | 'glossary' | 'cc0' | 'new' | 'trash' | 'notice' | 'ideas' | 'howto' | null;

export type DrawerTab = 'theme' | 'keys';

export const useDialogs = create<{
  open: DialogId;
  /** Treść okna z komunikatem (np. wynik importu). */
  notice: { title: string; text: string } | null;
  drawer: boolean;
  drawerTab: DrawerTab;
  show: (d: DialogId) => void;
  toggleDrawer: (v?: boolean, tab?: DrawerTab) => void;
  setDrawerTab: (t: DrawerTab) => void;
}>((set) => ({
  open: null,
  notice: null,
  drawer: false,
  drawerTab: 'theme',
  show: (open) => set({ open }),
  toggleDrawer: (v, tab) => set((s) => ({ drawer: v ?? !s.drawer, ...(tab ? { drawerTab: tab } : {}) })),
  setDrawerTab: (drawerTab) => set({ drawerTab }),
}));

/** Zapisz (Ctrl+S): pod bieżącą nazwą, a jeśli projekt jej nie ma — okno „Zapisz jako”. */
export function saveCommand(): void {
  if (!window.beatmaker?.projects) return;
  const name = useProject.getState().projectName;
  // Bit bez własnej nazwy (nowy albo nazwany automatycznie): najpierw zapytaj o nazwę.
  if (name && !isAutoNamed(name)) void saveProjectFile();
  else useDialogs.getState().show('saveAs');
}

export function showNotice(title: string, text: string): void {
  useDialogs.setState({ open: 'notice', notice: { title, text } });
}

/** Okno wyboru pliku (bez stałego elementu w interfejsie). */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.addEventListener('change', () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    });
    input.addEventListener('cancel', () => {
      resolve(null);
      input.remove();
    });
    document.body.append(input);
    input.click();
  });
}

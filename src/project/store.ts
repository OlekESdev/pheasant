import { create } from 'zustand';

// Stan projektu: jedyne miejsce, przez które moduły rozmawiają ze sobą.
// W etapie 1 zawiera tylko podstawy; nuty, dźwięki i mikser dojdą w kolejnych etapach.

export type WorkspaceId = 'compose' | 'arrange' | 'mix';

export interface ProjectState {
  name: string;
  bpm: number;
  workspace: WorkspaceId;
  /** Licznik zwiększany przy „Reset widoku”; panel układu reaguje na jego zmianę. */
  layoutResetCounter: number;
  setWorkspace: (id: WorkspaceId) => void;
  requestLayoutReset: () => void;
}

export const MIN_BPM = 40;
export const MAX_BPM = 240;

export const useProject = create<ProjectState>((set) => ({
  name: 'Nowy bit',
  bpm: 140,
  workspace: 'compose',
  layoutResetCounter: 0,
  setWorkspace: (workspace) => set({ workspace }),
  requestLayoutReset: () => set((s) => ({ layoutResetCounter: s.layoutResetCounter + 1 })),
}));

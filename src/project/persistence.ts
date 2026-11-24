// Tymczasowy autozapis projektu w pamięci programu. Zapis do plików w folderze projektu dojdzie razem z eksportem.
import type { KeyValueStorage } from '../ui/layoutStorage';
import type { ProjectDoc } from './types';
import { validateProject } from './validate';

export const PROJECT_KEY = 'sb.project.v1';

export function loadProject(storage: KeyValueStorage | undefined): ProjectDoc | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PROJECT_KEY);
    return raw ? validateProject(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveProject(storage: KeyValueStorage | undefined, doc: ProjectDoc): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PROJECT_KEY, JSON.stringify(doc));
    return true;
  } catch {
    return false;
  }
}

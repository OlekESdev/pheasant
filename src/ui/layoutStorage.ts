// Zapis układu paneli. W etapie 1 w pamięci okna; w etapie 6 przeniesiemy to do plików przestrzeni roboczych.

export const LAYOUT_KEY = 'beatmaker.layout';
export const LAYOUT_VERSION = 1;

export interface StoredLayout {
  version: number;
  layout: unknown;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Zwraca zapisany układ albo null, jeśli go nie ma, jest uszkodzony lub z innej wersji. Nigdy nie rzuca błędem. */
export function loadLayout(storage: KeyValueStorage | undefined): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(LAYOUT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLayout>;
    if (parsed.version !== LAYOUT_VERSION || typeof parsed.layout !== 'object' || parsed.layout === null) return null;
    return parsed.layout;
  } catch {
    return null;
  }
}

export function saveLayout(storage: KeyValueStorage | undefined, layout: unknown): void {
  if (!storage) return;
  try {
    const data: StoredLayout = { version: LAYOUT_VERSION, layout };
    storage.setItem(LAYOUT_KEY, JSON.stringify(data));
  } catch {
    // Brak miejsca lub zablokowana pamięć: układ po prostu nie zostanie zapamiętany.
  }
}

export function clearLayout(storage: KeyValueStorage | undefined): void {
  try {
    storage?.removeItem(LAYOUT_KEY);
  } catch {
    // ignorujemy
  }
}

/** Bezpieczny dostęp do localStorage (w niektórych sytuacjach samo odwołanie rzuca wyjątek). */
export function browserStorage(): KeyValueStorage | undefined {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

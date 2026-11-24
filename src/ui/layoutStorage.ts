// Zapis układu paneli — osobno dla każdej przestrzeni roboczej (Compose, Arrange, Mix).

export const LAYOUT_KEY = 'beatmaker.layout';
export const LAYOUT_VERSION = 3;

export const layoutKey = (workspace = 'compose') => `${LAYOUT_KEY}.${workspace}`;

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
export function loadLayout(storage: KeyValueStorage | undefined, workspace = 'compose'): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(layoutKey(workspace));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLayout>;
    if (parsed.version !== LAYOUT_VERSION || typeof parsed.layout !== 'object' || parsed.layout === null) return null;
    return parsed.layout;
  } catch {
    return null;
  }
}

export function saveLayout(storage: KeyValueStorage | undefined, layout: unknown, workspace = 'compose'): void {
  if (!storage) return;
  try {
    const data: StoredLayout = { version: LAYOUT_VERSION, layout };
    storage.setItem(layoutKey(workspace), JSON.stringify(data));
  } catch {
    // Brak miejsca lub zablokowana pamięć: układ po prostu nie zostanie zapamiętany.
  }
}

export function clearLayout(storage: KeyValueStorage | undefined, workspace = 'compose'): void {
  try {
    storage?.removeItem(layoutKey(workspace));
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

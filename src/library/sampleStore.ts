// Magazyn plików audio zaimportowanych przez użytkownika (IndexedDB w danych programu).
// Zapis do folderu projektu dojdzie razem z plikami projektów.

const DB_NAME = 'sb-samples';
const STORE = 'samples';
export const MAX_IMPORT_BYTES = 60 * 1024 * 1024;

export interface StoredSample {
  id: string;
  name: string;
  bytes: ArrayBuffer;
  added: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB'));
  });
}

export async function saveSample(sample: StoredSample): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(sample);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('zapis próbki'));
  });
  db.close();
}

export async function loadSample(id: string): Promise<StoredSample | null> {
  const db = await openDb();
  const result = await new Promise<StoredSample | null>((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as StoredSample | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('odczyt próbki'));
  });
  db.close();
  return result;
}

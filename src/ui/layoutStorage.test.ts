import { describe, expect, it } from 'vitest';
import { clearLayout, layoutKey, loadLayout, saveLayout, type KeyValueStorage } from './layoutStorage';

function memory(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('zapis układu paneli', () => {
  it('zapisuje i odczytuje układ', () => {
    const s = memory();
    saveLayout(s, { grid: 1 });
    expect(loadLayout(s)).toEqual({ grid: 1 });
  });

  it('uszkodzony zapis daje null zamiast błędu', () => {
    const s = memory();
    s.data.set(layoutKey(), '{nie json');
    expect(loadLayout(s)).toBeNull();
    s.data.set(layoutKey(), JSON.stringify({ version: 999, layout: {} }));
    expect(loadLayout(s)).toBeNull();
  });

  it('każda przestrzeń robocza ma własny układ', () => {
    const s = memory();
    saveLayout(s, { a: 1 }, 'compose');
    saveLayout(s, { b: 2 }, 'mix');
    expect(loadLayout(s, 'compose')).toEqual({ a: 1 });
    expect(loadLayout(s, 'mix')).toEqual({ b: 2 });
    expect(loadLayout(s, 'arrange')).toBeNull();
    clearLayout(s, 'mix');
    expect(loadLayout(s, 'mix')).toBeNull();
    expect(loadLayout(s, 'compose')).toEqual({ a: 1 });
  });

  it('brak pamięci i czyszczenie działają bez błędów', () => {
    expect(loadLayout(undefined)).toBeNull();
    const s = memory();
    saveLayout(s, { a: 1 });
    clearLayout(s);
    expect(loadLayout(s)).toBeNull();
  });

  it('pamięć rzucająca wyjątki nie psuje programu', () => {
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
      removeItem: () => {
        throw new Error('x');
      },
    };
    expect(loadLayout(broken)).toBeNull();
    expect(() => saveLayout(broken, {})).not.toThrow();
    expect(() => clearLayout(broken)).not.toThrow();
  });
});

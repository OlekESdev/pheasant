import { describe, expect, it } from 'vitest';
import { clearLayout, LAYOUT_KEY, loadLayout, saveLayout, type KeyValueStorage } from './layoutStorage';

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
    s.data.set(LAYOUT_KEY, '{nie json');
    expect(loadLayout(s)).toBeNull();
    s.data.set(LAYOUT_KEY, JSON.stringify({ version: 999, layout: {} }));
    expect(loadLayout(s)).toBeNull();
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

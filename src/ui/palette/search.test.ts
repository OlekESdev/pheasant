import { describe, expect, it } from 'vitest';
import { filterEntries, fold } from './search';

const e = (label: string, search = '') => ({ label, search });

describe('paleta poleceń', () => {
  it('ignoruje wielkość liter i polskie znaki', () => {
    expect(fold('Pokaż Głośność')).toBe('pokaz glosnosc');
  });
  it('znajduje po słowach kluczowych i sortuje trafienia w nazwie wyżej', () => {
    const list = [e('Zapisz projekt', 'save'), e('Eksport do WAV', 'stemy plik'), e('Pokaż mixer', 'mikser glosnosc')];
    expect(filterEntries(list, 'stemy').map((x) => x.label)).toEqual(['Eksport do WAV']);
    expect(filterEntries(list, 'GŁOŚNOŚĆ').map((x) => x.label)).toEqual(['Pokaż mixer']);
    expect(filterEntries(list, 'pokaz mix')).toHaveLength(1);
    expect(filterEntries(list, '')).toHaveLength(3);
    expect(filterEntries([e('Motyw Glass'), e('Eksport', 'glass?')], 'glass')[0]!.label).toBe('Motyw Glass');
  });
});

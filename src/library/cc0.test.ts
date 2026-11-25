import { describe, expect, it } from 'vitest';
import { extOf, parseTags, searchCc0, sha256Hex } from './cc0';

const e = (name: string, category: string, tags: string[]): SbCc0Entry => ({ id: `cc0-${name}`, name, file: 'x.wav', sha256: 'x', source: '', author: 'Ala', license: 'CC0-1.0', added: '', category, tags });

describe('CC0', () => {
  it('liczy SHA-256 jak standard', async () => {
    expect(await sha256Hex(new TextEncoder().encode('abc').buffer)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('czyta tagi i rozszerzenia', () => {
    expect(parseTags('Dusty, trap;  trap\nlo-fi')).toEqual(['dusty', 'trap', 'lo-fi']);
    expect(extOf('Kick.Final.WAV')).toBe('wav');
    expect(extOf('bez')).toBe('');
  });
  it('wyszukuje po nazwie, tagach, autorze i kategorii', () => {
    const list = [e('Vinyl Kick', 'kick', ['dusty', 'boom bap']), e('Rain FX', 'fx', ['dark'])];
    expect(searchCc0(list, 'winyl', 'all')).toHaveLength(0);
    expect(searchCc0(list, 'vinyl', 'all')).toHaveLength(1);
    expect(searchCc0(list, '', 'kick')).toHaveLength(1);
    expect(searchCc0(list, '', 'cc0')).toHaveLength(2);
    expect(searchCc0(list, 'ala', 'all')).toHaveLength(2);
    expect(searchCc0(list, '', 'all', { character: 'dark' }).map((x) => x.name)).toEqual(['Rain FX']);
  });
});

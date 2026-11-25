import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addCc0, freeName, inside, isSampleId, isSettingsKey, listJson, listProjects, loadProject, MAX_VERSIONS, missingSamples, readCc0, readJson, readRegistry, safeName, saveProject, writeJson } from './storage';

let root = '';
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-proj-'));
});
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('zapis projektów', () => {
  it('czyści nazwy i nie pozwala wyjść poza folder', () => {
    expect(safeName('../../Windows')).toBe('Windows');
    expect(safeName('a/b\\c')).toBe('a b c');
    expect(safeName('NUL')).toBe('Projekt');
    expect(safeName(42)).toBe('Projekt');
    expect(() => inside(root, '..', 'x')).toThrow();
    expect(() => inside(root, '')).toThrow();
    expect(inside(root, 'Beat')).toBe(path.join(root, 'Beat'));
    expect(isSampleId('smp-abc_1')).toBe(true);
    expect(isSampleId('../x')).toBe(false);
  });

  it('zapisuje, odczytuje i kopiuje próbki', () => {
    const bytes = new Uint8Array([1, 2, 3]);
    saveProject(root, 'Mój beat', '{"a":1}', [{ id: 'smp-1', name: 'pętla.wav', bytes }]);
    expect(listProjects(root).map((p) => p.name)).toEqual(['Mój beat']);
    expect(missingSamples(root, 'Mój beat', ['smp-1', 'smp-2', '../evil'])).toEqual(['smp-2']);
    const loaded = loadProject(root, 'Mój beat');
    expect(loaded.json).toBe('{"a":1}');
    expect(loaded.samples).toEqual([{ id: 'smp-1', name: 'pętla.wav', bytes }]);
  });

  it('trzyma najwyżej 50 poprzednich wersji', () => {
    for (let i = 0; i < MAX_VERSIONS + 5; i++) saveProject(root, 'B', JSON.stringify({ i }), [], 1_700_000_000_000 + i * 1000);
    expect(fs.readdirSync(path.join(root, 'B', 'versions')).length).toBe(MAX_VERSIONS);
    // ta sama treść nie tworzy nowej wersji
    expect(saveProject(root, 'B', JSON.stringify({ i: MAX_VERSIONS + 4 })).changed).toBe(false);
  });

  it('odrzuca uszkodzony JSON', () => {
    expect(() => saveProject(root, 'X', '{zepsuty')).toThrow();
  });

  it('dobiera wolną nazwę', () => {
    expect(freeName(root, 'Beat')).toBe('Beat');
    saveProject(root, 'Beat', '{}');
    expect(freeName(root, 'Beat')).toBe('Beat 2');
  });
});

describe('motywy i ustawienia', () => {
  it('zapisuje i listuje pliki JSON, pomija inne i niebezpieczne nazwy', () => {
    expect(writeJson(root, '../Mój motyw', '{"a":1}')).toBe('Mój motyw');
    fs.writeFileSync(path.join(root, 'notatka.txt'), 'x');
    expect(listJson(root)).toEqual([{ file: 'Mój motyw', text: '{"a":1}' }]);
    expect(readJson(root, 'Mój motyw')).toBe('{"a":1}');
    expect(readJson(root, 'brak')).toBeNull();
    expect(() => writeJson(root, 'x', 'nie json')).toThrow();
    expect(isSettingsKey('skroty')).toBe(true);
    expect(isSettingsKey('../x')).toBe(false);
  });
});

describe('biblioteka CC0', () => {
  it('liczy SHA-256, kopiuje plik, prowadzi rejestr i nie dubluje plików', () => {
    const bytes = new Uint8Array([82, 73, 70, 70, 1, 2, 3]);
    const { entry, duplicate } = addCc0(root, { name: 'Kick z Freesound', ext: 'wav', source: 'https://freesound.org/s/1/', author: 'Jan', category: 'kick', tags: ['Dusty', 'trap'] }, bytes, new Date('2026-11-25T10:00:00Z'));
    expect(duplicate).toBe(false);
    // SHA-256 z bajtów pliku (sprawdzone niezależnie przez node:crypto)
    expect(entry.sha256).toBe('9b46e36714cd80d334bbec74c107471bb599d3e5773322c32fca05d8f70151ae');
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
    expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(entry.id).toBe(`cc0-${entry.sha256.slice(0, 16)}`);
    expect(entry.license).toBe('CC0-1.0');
    expect(entry.tags).toEqual(['dusty', 'trap']);
    expect(readCc0(root, entry.id)).toEqual(bytes);
    expect(readRegistry(root)).toHaveLength(1);
    expect(fs.readFileSync(path.join(root, 'REJESTR.md'), 'utf8')).toContain(entry.sha256);
    expect(addCc0(root, { name: 'Kopia', ext: 'wav' }, bytes).duplicate).toBe(true);
    expect(readRegistry(root)).toHaveLength(1);
    expect(() => addCc0(root, { ext: 'exe' }, bytes)).toThrow();
    expect(readCc0(root, '../x')).toBeNull();
  });
});

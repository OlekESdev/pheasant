import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveAppFolders, resolveUserData } from './folders';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pheasant-'));

describe('foldery programu', () => {
  it('nowa instalacja dostaje angielskie nazwy', () => {
    const docs = tmp();
    const f = resolveAppFolders(docs);
    expect(f.projects).toBe(path.join(docs, 'Pheasant', 'Projects'));
    expect(f.library).toBe(path.join(docs, 'Pheasant', 'Library'));
  });
  it('stare foldery „Słuchaj Bażancie” są przenoszone razem z bitami', () => {
    const docs = tmp();
    const old = path.join(docs, 'Słuchaj Bażancie', 'Projekty', 'Mój bit');
    fs.mkdirSync(old, { recursive: true });
    fs.writeFileSync(path.join(old, 'projekt.json'), '{}');
    const f = resolveAppFolders(docs);
    expect(fs.existsSync(path.join(f.projects, 'Mój bit', 'projekt.json'))).toBe(true);
    expect(f.projects).toBe(path.join(docs, 'Pheasant', 'Projects'));
    expect(fs.existsSync(path.join(docs, 'Słuchaj Bażancie'))).toBe(false);
  });
  it('istniejący nowy folder nie jest nadpisywany', () => {
    const docs = tmp();
    fs.mkdirSync(path.join(docs, 'Pheasant', 'Projects'), { recursive: true });
    fs.mkdirSync(path.join(docs, 'Słuchaj Bażancie', 'Projekty'), { recursive: true });
    const f = resolveAppFolders(docs);
    expect(f.projects).toBe(path.join(docs, 'Pheasant', 'Projects'));
    expect(fs.existsSync(path.join(docs, 'Słuchaj Bażancie', 'Projekty'))).toBe(true);
  });
  it('dane okna zostają w starym folderze, jeśli już są', () => {
    const appData = tmp();
    expect(resolveUserData(appData)).toBe(path.join(appData, 'Pheasant'));
    fs.mkdirSync(path.join(appData, 'Słuchaj Bażancie'));
    expect(resolveUserData(appData)).toBe(path.join(appData, 'Słuchaj Bażancie'));
  });
});

import { describe, expect, it } from 'vitest';
import { assignCombo, comboFromEvent, comboIndex, DEFAULT_BINDINGS, displayCombo, isPianoKey, keyName, mergeBindings } from './keys';

const ev = (code: string, mods: Partial<{ ctrlKey: boolean; shiftKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({
  code,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
});

describe('skróty klawiszowe', () => {
  it('zamienia naciśnięcie na tekst', () => {
    expect(comboFromEvent(ev('KeyS', { ctrlKey: true }))).toBe('Ctrl+S');
    expect(comboFromEvent(ev('KeyZ', { ctrlKey: true, shiftKey: true }))).toBe('Ctrl+Shift+Z');
    expect(comboFromEvent(ev('Space'))).toBe('Space');
    expect(comboFromEvent(ev('Comma', { ctrlKey: true }))).toBe('Ctrl+,');
    expect(comboFromEvent(ev('ControlLeft', { ctrlKey: true }))).toBeNull();
    expect(keyName('Digit1')).toBe('1');
    expect(keyName('Numpad5')).toBe('Num5');
    expect(displayCombo('Ctrl+Space')).toBe('Ctrl+Spacja');
  });

  it('wykrywa klawisze pianina', () => {
    expect(isPianoKey('Z')).toBe(true);
    expect(isPianoKey('2')).toBe(true);
    expect(isPianoKey('-')).toBe(true);
    expect(isPianoKey('Ctrl+Z')).toBe(false);
    expect(isPianoKey('F')).toBe(false);
    expect(isPianoKey('F5')).toBe(false);
  });

  it('uzupełnia plik domyślnymi i odrzuca śmieci', () => {
    const b = mergeBindings({ bindings: { save: ['Ctrl+W', 42, 'zła kombinacja z spacjami'], nieznana: ['X'] } });
    expect(b.save).toEqual(['Ctrl+W']);
    expect(b.undo).toEqual(DEFAULT_BINDINGS.undo);
    expect(mergeBindings(null)).toEqual(DEFAULT_BINDINGS);
    expect(mergeBindings({ settings: ['Ctrl++'] }).settings).toEqual(['Ctrl++']);
  });

  it('przypisanie zabiera kombinację innej akcji', () => {
    const { bindings, takenFrom } = assignCombo(DEFAULT_BINDINGS, 'export', 'Ctrl+S');
    expect(takenFrom).toBe('save');
    expect(bindings.save).toEqual([]);
    expect(bindings.export).toEqual(['Ctrl+E', 'Ctrl+S']);
    const r = assignCombo(DEFAULT_BINDINGS, 'redo', 'Ctrl+R', 1);
    expect(r.bindings.redo).toEqual(['Ctrl+Y', 'Ctrl+R']);
    expect(comboIndex(DEFAULT_BINDINGS).get('Ctrl+Shift+Z')).toBe('redo');
  });
});

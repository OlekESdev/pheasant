import { describe, expect, it } from 'vitest';
import { inScale } from '../project/theory';
import type { ProjectKey } from '../project/types';
import { BASS_STYLES, buildIdea, CHORD_STYLES, degreePitch, IDEA_STYLES, MELODY_STYLES, PROGRESSIONS, progressionsFor, type IdeaKind } from './ideas';

const keys: ProjectKey[] = [{ root: 5, mode: 'minor' }, { root: 0, mode: 'major' }, { root: 11, mode: 'minor' }];
const END = 4 * 16 * 12;

describe('gotowe pomysły', () => {
  it('stopnie skali', () => {
    expect(degreePitch({ root: 0, mode: 'major' }, 0, 4)).toBe(60);
    expect(degreePitch({ root: 0, mode: 'major' }, 7, 4)).toBe(72);
    expect(degreePitch({ root: 9, mode: 'minor' }, -1, 4)).toBe(67);
  });
  it('jest dużo do wyboru w obu trybach', () => {
    expect(progressionsFor('minor').length).toBeGreaterThanOrEqual(6);
    expect(progressionsFor('major').length).toBeGreaterThanOrEqual(5);
    expect(CHORD_STYLES.length + MELODY_STYLES.length + BASS_STYLES.length).toBeGreaterThanOrEqual(25);
    expect(PROGRESSIONS.every((p) => p.bars.length === 8)).toBe(true);
  });
  it('każda kombinacja: nuty w skali, w granicach patternu, bez nakładania tej samej wysokości', () => {
    for (const key of keys) {
      for (const prog of progressionsFor(key.mode)) {
        for (const kind of Object.keys(IDEA_STYLES) as IdeaKind[]) {
          for (const style of IDEA_STYLES[kind]) {
            for (const part of ['A', 'B'] as const) {
              const notes = buildIdea(kind, style.id, prog.id, key, part);
              const tag = `${kind}/${style.id}/${prog.id}/${part}`;
              expect(notes.length, tag).toBeGreaterThan(3);
              const byPitch = new Map<number, number>();
              for (const n of [...notes].sort((a, b) => a.start - b.start)) {
                expect(inScale(n.pitch, key), tag).toBe(true);
                expect(n.start, tag).toBeGreaterThanOrEqual(0);
                expect(n.start + n.length, tag).toBeLessThanOrEqual(END);
                expect(n.length, tag).toBeGreaterThan(0);
                expect(byPitch.get(n.pitch) ?? 0, tag).toBeLessThanOrEqual(n.start);
                byPitch.set(n.pitch, n.start + n.length);
              }
              const ps = notes.map((n) => n.pitch);
              if (kind === 'bass') expect(Math.max(...ps), tag).toBeLessThan(48);
              if (kind === 'melody') expect(Math.min(...ps), tag).toBeGreaterThanOrEqual(52);
              if (kind !== 'chords') expect(Math.max(...ps) - Math.min(...ps), tag).toBeLessThanOrEqual(24);
            }
          }
        }
      }
    }
  });
  it('część B kończy frazę inaczej niż A', () => {
    const k = keys[0]!;
    expect(buildIdea('melody', 'simple', 'm-epic', k, 'B')).not.toEqual(buildIdea('melody', 'simple', 'm-epic', k, 'A'));
  });
});

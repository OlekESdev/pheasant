import { describe, expect, it } from 'vitest';
import { stepDuration } from '../engine/scheduler';
import { createDefaultProject } from '../project/defaultProject';
import { audibleGroups, exportPlan, lastAudible, PRE_ROLL, safeFileName, stemDoc } from './plan';

describe('plan eksportu', () => {
  const doc = createDefaultProject();

  it('utwór: każdy krok raz, z ogonem', () => {
    const plan = exportPlan(doc, 'song', 'song');
    expect(plan.steps.length).toBe(64);
    expect(plan.steps[0]).toEqual({ position: 0, time: PRE_ROLL });
    expect(plan.tail).toBe(true);
    expect(plan.cutStart).toBe(PRE_ROLL);
    expect(plan.musicSeconds).toBeCloseTo(64 * stepDuration(doc.bpm), 9);
  });

  it('pętla: dwa przebiegi, do pliku trafia drugi', () => {
    const plan = exportPlan(doc, 'pattern', 'loop');
    expect(plan.steps.length).toBe(128);
    expect(plan.steps[64]!.position).toBe(0);
    expect(plan.tail).toBe(false);
    expect(plan.cutStart).toBeCloseTo(PRE_ROLL + plan.musicSeconds, 9);
  });

  it('swing przesuwa nieparzyste kroki tak jak na żywo', () => {
    const plan = exportPlan({ ...doc, swing: 100 }, 'pattern', 'song');
    const d = stepDuration(doc.bpm);
    expect(plan.steps[1]!.time - plan.steps[0]!.time).toBeCloseTo(d + d / 3, 9);
    expect(plan.steps[2]!.time - plan.steps[0]!.time).toBeCloseTo(2 * d, 9);
  });

  it('stem zostawia tylko jedną grupę i zdejmuje solo', () => {
    const withSolo = { ...doc, channels: doc.channels.map((c, i) => ({ ...c, solo: i < 2 })) };
    const stem = stemDoc(withSolo, 'drums');
    for (const [i, c] of stem.channels.entries()) {
      expect(c.solo).toBe(false);
      expect(c.mute).toBe(!(i < 2 && c.group === 'drums'));
    }
    expect(stem.mixer.master.glue).toBe(0);
    expect(stem.mixer.master.clip).toBe(0);
  });

  it('pomija grupy bez dźwięku', () => {
    const groups = audibleGroups(doc);
    expect(groups.length).toBeGreaterThan(0);
    const muted = { ...doc, mixer: { ...doc.mixer, groups: { ...doc.mixer.groups, drums: { ...doc.mixer.groups.drums, mute: true } } } };
    expect(audibleGroups(muted)).not.toContain('drums');
  });

  it('znajduje koniec ogona', () => {
    const a = new Float32Array(100);
    a[70] = 0.01;
    expect(lastAudible([a, new Float32Array(100)], 10)).toBe(71);
    expect(lastAudible([new Float32Array(100)], 10)).toBe(10);
  });

  it('nazwy plików bez zakazanych znaków', () => {
    expect(safeFileName('mój: beat/v2?')).toBe('mój beat v2');
    expect(safeFileName('  ...  ')).toBe('beat');
    expect(safeFileName('CON')).toBe('beat');
    expect(safeFileName('beat. ')).toBe('beat');
  });
});

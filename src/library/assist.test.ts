import { describe, expect, it } from 'vitest';
import { createPracticeProject } from '../project/defaultProject';
import { validateProject } from '../project/validate';
import { nextTip, progFor, projectFacts, tipCommands, type TipId } from './assist';
import { projectFromTemplate, TEMPLATES } from './templates';

describe('asystent „co dalej”', () => {
  it('prowadzi od pustego projektu do gotowego utworu samymi kliknięciami „zrób za mnie”', () => {
    let doc = createPracticeProject();
    const seen: TipId[] = [];
    for (let i = 0; i < 10; i++) {
      const tip = nextTip(doc, false);
      seen.push(tip);
      const cmds = tipCommands(doc, tip, progFor(doc, null));
      if (!cmds.length) break;
      for (const c of cmds) doc = c.apply(doc);
      expect(validateProject(JSON.parse(JSON.stringify(doc))), tip).toEqual(doc);
    }
    expect(seen).toEqual(['groove', 'bass', 'chords', 'melody', 'arrange', 'vocal']);
    const f = projectFacts(doc);
    expect(f).toMatchObject({ kick: true, backbeat: true, bass: true, melodic: 2 });
    expect(f.bars).toBeGreaterThanOrEqual(32);
    expect(doc.patterns.map((p) => p.name)).toContain('Zwrotka');
  });
  it('gotowy bit nie potrzebuje już niczego oprócz wokalu i eksportu; kroki można odkładać', () => {
    const doc = projectFromTemplate(TEMPLATES[3]!);
    expect(nextTip(doc, false)).toBe('vocal');
    expect(nextTip(doc, false, new Set<TipId>(['vocal']))).toBe('export');
    expect(nextTip(doc, true, new Set<TipId>(['vocal']))).toBe('done');
  });
  it('progresja pasuje do trybu tonacji', () => {
    const doc = createPracticeProject();
    expect(progFor(doc, 'M-pop')).toBe('m-dark');
    expect(progFor(doc, 'm-sad')).toBe('m-sad');
  });
});

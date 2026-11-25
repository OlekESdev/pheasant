import { describe, expect, it } from 'vitest';
import { validateProject } from '../project/validate';
import { projectFromTemplate, TEMPLATES } from './templates';

describe('szablony startowe', () => {
  it('jest 9 szablonów z master-planu, każdy daje poprawny projekt z rytmem', () => {
    expect(TEMPLATES.map((t) => t.bpm)).toEqual([140, 142, 90, 80, 110, 124, 88, 75, 85]);
    for (const t of TEMPLATES) {
      const doc = projectFromTemplate(t);
      expect(validateProject(JSON.parse(JSON.stringify(doc))), t.id).toEqual(doc);
      const hits = Object.values(doc.patterns[0]!.steps).reduce((s, a) => s + a.filter((v) => v > 0).length, 0);
      expect(hits, t.id).toBeGreaterThan(20);
    }
  });
});

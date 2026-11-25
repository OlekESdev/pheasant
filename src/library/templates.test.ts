import { describe, expect, it } from 'vitest';
import { inScale } from '../project/theory';
import { validateProject } from '../project/validate';
import { applyGroove, autoArrange, insertIdea, partBName } from './ideaCommands';
import { PROGRESSIONS } from './ideas';
import { projectFromTemplate, randomTemplate, TEMPLATE_GENRES, TEMPLATES } from './templates';

describe('gotowe bity', () => {
  it('jest ich dużo, w wielu gatunkach; zostały szablony z master-planu', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(24);
    expect(TEMPLATE_GENRES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const bpm of [140, 142, 90, 80, 110, 124, 88, 75, 85]) expect(TEMPLATES.some((t) => t.bpm === bpm), String(bpm)).toBe(true);
  });
  it('każdy daje poprawny, kompletny utwór: perkusja, bas, akordy, melodia, układ', () => {
    for (const t of TEMPLATES) {
      expect(PROGRESSIONS.find((p) => p.id === t.prog)?.mode, t.id).toBe(t.key.mode);
      const doc = projectFromTemplate(t);
      expect(validateProject(JSON.parse(JSON.stringify(doc))), t.id).toEqual(doc);
      const hook = doc.patterns[0]!;
      const hits = Object.values(hook.steps).reduce((s, a) => s + a.filter((v) => v > 0).length, 0);
      expect(hits, t.id).toBeGreaterThan(20);
      for (const kind of ['bass', 'chords', 'melody']) expect(t.parts.some((p) => p.kind === kind), `${t.id} ${kind}`).toBe(true);
      for (const c of doc.channels.slice(t.rows.length)) {
        const notes = hook.notes[c.id]!;
        expect(notes.length, `${t.id} ${c.name}`).toBeGreaterThan(3);
        expect(notes.every((n) => inScale(n.pitch, doc.key)), `${t.id} ${c.name}`).toBe(true);
      }
      expect(doc.patterns.map((p) => p.name)).toEqual(['Refren', 'Refren B', 'Intro', 'Zwrotka']);
      expect(doc.patterns[1]!.notes).not.toEqual(hook.notes);
      const end = Math.max(...doc.arrangement.clips.map((c) => c.start + c.length));
      expect(end / 16, t.id).toBeGreaterThanOrEqual(32);
      const intro = doc.patterns[2]!;
      expect(Object.values(intro.steps).flat().some((v) => v > 0), `${t.id} intro bez bębnów`).toBe(false);
      const verse = doc.patterns[3]!;
      expect(Object.values(verse.notes).flat().length, `${t.id} zwrotka lżejsza`).toBeLessThan(Object.values(hook.notes).flat().length);
    }
  });
  it('losowy bit jest poprawny i powtarzalny dla tego samego ziarna', () => {
    for (let s = 1; s <= 40; s++) {
      const t = randomTemplate(s);
      const doc = projectFromTemplate(t);
      expect(validateProject(JSON.parse(JSON.stringify(doc))), String(s)).toEqual(doc);
    }
    expect(randomTemplate(7)).toEqual(randomTemplate(7));
    expect(new Set(Array.from({ length: 30 }, (_, i) => randomTemplate(i + 1).prog)).size).toBeGreaterThan(4);
  });
});

describe('komendy „zrób to za mnie”', () => {
  const base = () => projectFromTemplate(TEMPLATES[0]!);
  it('wstawienie pomysłu: 4 takty do bieżącego patternu, 8 taktów tworzy część B', () => {
    const doc = base();
    const lead = doc.channels.at(-1)!;
    const one = { ...doc, patterns: [doc.patterns[0]!], arrangement: { ...doc.arrangement, clips: [{ id: 'c', patternId: 'pat-1', track: 0, start: 0, length: 64 }] } };
    const a = insertIdea(lead.id, 'melody', 'simple', 'm-epic', false).apply(one);
    expect(a.patterns).toHaveLength(1);
    expect(a.patterns[0]!.notes[lead.id]).not.toEqual(one.patterns[0]!.notes[lead.id]);
    const b = insertIdea(lead.id, 'melody', 'simple', 'm-epic', true).apply(one);
    expect(b.patterns.map((p) => p.name)).toEqual(['Refren', partBName('Refren')]);
    expect(b.arrangement.clips.map((c) => [c.patternId === 'pat-1', c.start])).toEqual([[true, 0], [false, 64]]);
    // ponowne wstawienie nie mnoży patternów
    const c = insertIdea(lead.id, 'melody', 'catchy', 'm-sad', true).apply(b);
    expect(c.patterns).toHaveLength(2);
    expect(validateProject(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });
  it('gotowy rytm trafia do pasujących dźwięków i dodaje brakujące', () => {
    const doc = base();
    const house = TEMPLATES.find((t) => t.id === 'house-124')!;
    const out = applyGroove(house.rows).apply(doc);
    const kick = out.channels.find((c) => c.kind === 'kick')!;
    expect(out.patterns[0]!.steps[kick.id]!.slice(0, 16).map((v) => (v ? 'x' : '.')).join('')).toBe('x...x...x...x...');
    expect(out.channels.length).toBe(doc.channels.length + 1); // conga
    expect(validateProject(JSON.parse(JSON.stringify(out)))).toEqual(out);
  });
  it('ułożenie utworu można powtarzać — nie mnoży patternów', () => {
    const doc = base();
    const again = autoArrange().apply(doc);
    expect(again.patterns.map((p) => p.name).sort()).toEqual(doc.patterns.map((p) => p.name).sort());
    expect(again.arrangement.clips).toHaveLength(12);
  });
});

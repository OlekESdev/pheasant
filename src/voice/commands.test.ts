import { describe, expect, it } from 'vitest';
import { createDefaultProject as newProject } from '../project/defaultProject';
import { validateProject } from '../project/validate';
import { addTake, deleteClip, moveFx, setFades, setVoiceSettings, splitClip, trimEnd, trimStart } from './commands';
import { FX_IDS } from './types';

const take = { id: 'voc-a', name: 'Nagranie 1', sampleRate: 48000, length: 48000 * 4 };
const base = () => addTake(take, 1, 'c1').apply(newProject());

describe('komendy wokalu', () => {
  it('nagranie dodaje klip na całą długość', () => {
    const v = base().voice!;
    expect(v.clips[0]).toMatchObject({ takeId: 'voc-a', start: 1, offset: 0, duration: 4 });
  });
  it('podział i przycinanie trzymają dźwięk w miejscu', () => {
    let d = splitClip('c1', 2.5, 'c2').apply(base());
    const [a, b] = d.voice!.clips;
    expect(a).toMatchObject({ start: 1, duration: 1.5 });
    expect(b).toMatchObject({ start: 2.5, offset: 1.5, duration: 2.5 });
    d = trimStart('c2', 3).apply(d);
    expect(d.voice!.clips[1]).toMatchObject({ start: 3, offset: 2, duration: 2 });
    d = trimStart('c2', 0).apply(d); // nie dalej niż początek nagrania
    expect(d.voice!.clips[1]).toMatchObject({ start: 1, offset: 0 });
    d = trimEnd('c1', 99).apply(d); // nie dalej niż koniec nagrania
    expect(d.voice!.clips[0]!.duration).toBeCloseTo(4);
  });
  it('rampy nie zachodzą na siebie', () => {
    const d = setFades('c1', 3, 3).apply(base());
    const c = d.voice!.clips[0]!;
    expect(c.fadeIn + c.fadeOut).toBeLessThanOrEqual(c.duration + 1e-9);
  });
  it('kolejność efektów i usuwanie', () => {
    let d = moveFx('eq', 1).apply(base());
    expect(d.voice!.settings.order.slice(0, 2)).toEqual(['comp', 'eq']);
    d = deleteClip('c1').apply(d);
    expect(d.voice!.clips).toEqual([]);
    expect(d.voice!.takes).toEqual([]);
  });
  it('zapis i odczyt projektu zachowuje wokal, śmieci są odrzucane', () => {
    const d = setVoiceSettings((s) => ({ ...s, tune: { ...s.tune, on: true, mode: 'chromatic' } })).apply(base());
    const back = validateProject(JSON.parse(JSON.stringify(d)))!;
    expect(back.voice).toEqual(d.voice);
    const bad = validateProject({ ...JSON.parse(JSON.stringify(d)), voice: { takes: [{ id: '../x' }], clips: [{ id: 'q', takeId: 'nope', duration: 1 }], settings: { order: ['eq', 'eq', 'hack'], comp: { ratio: 999 } } } })!;
    expect(bad.voice!.takes).toEqual([]);
    expect(bad.voice!.clips).toEqual([]);
    expect(bad.voice!.settings.order).toHaveLength(FX_IDS.length);
    expect(bad.voice!.settings.comp.ratio).toBe(20);
  });
});

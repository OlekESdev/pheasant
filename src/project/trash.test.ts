import { describe, expect, it } from 'vitest';
import { addClip, duplicatePattern, removeChannel, removePattern, restoreFromTrash, setStep } from './commands';
import { createDefaultProject } from './defaultProject';
import { validateProject } from './validate';

describe('kosz projektu', () => {
  it('usunięty dźwięk trafia do kosza i wraca z kratkami w tym samym miejscu', () => {
    const d0 = createDefaultProject();
    const d1 = removeChannel('ch-clap', 1000).apply(d0);
    expect(d1.channels.some((c) => c.id === 'ch-clap')).toBe(false);
    expect(d1.trash).toHaveLength(1);
    expect(d1.trash![0]).toMatchObject({ kind: 'channel', index: 1, deletedAt: 1000 });
    // kosz przetrwa zapis i odczyt projektu
    const loaded = validateProject(JSON.parse(JSON.stringify(d1)))!;
    expect(loaded.trash).toEqual(d1.trash);
    const d2 = restoreFromTrash(d1.trash![0]!.id).apply(loaded);
    expect(d2.channels[1]!.id).toBe('ch-clap');
    expect(d2.patterns[0]!.steps['ch-clap']).toEqual(d0.patterns[0]!.steps['ch-clap']);
    expect(d2.trash).toEqual([]);
  });

  it('usunięty pattern wraca razem z klipami na playliście', () => {
    let d = createDefaultProject();
    d = duplicatePattern('pat-1', 'pat-2').apply(d);
    d = setStep('ch-kick', 5, 100).apply(d);
    d = addClip({ id: 'c2', patternId: 'pat-2', track: 1, start: 64, length: 64 }).apply(d);
    const removed = removePattern('pat-2', 5).apply(d);
    expect(removed.patterns).toHaveLength(1);
    expect(removed.arrangement.clips.some((c) => c.patternId === 'pat-2')).toBe(false);
    const back = restoreFromTrash(removed.trash![0]!.id).apply(removed);
    expect(back.patterns.map((p) => p.id)).toEqual(['pat-1', 'pat-2']);
    expect(back.arrangement.clips.find((c) => c.id === 'c2')?.patternId).toBe('pat-2');
  });

  it('trzyma najwyżej 30 elementów', () => {
    let d = createDefaultProject();
    for (let i = 0; i < 40; i++) {
      d = restoreFromTrash('brak').apply(d);
      d = removeChannel(d.channels[0]!.id, i).apply({ ...d, channels: [...d.channels, { ...d.channels[0]!, id: `x${i}` }] });
    }
    expect(d.trash!.length).toBe(30);
  });
});

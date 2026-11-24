import { describe, expect, it } from 'vitest';
import {
  addChannel,
  clearChannelSteps,
  copyFirstBarToAll,
  moveChannel,
  randomizeChannel,
  removeChannel,
  setBpm,
  setChannelParam,
  setChannelProps,
  setPatternLength,
  setStep,
  setSwing,
  toggleStep,
} from './commands';
import { createDefaultProject } from './defaultProject';
import { emptyHistory, execute, HISTORY_LIMIT, MERGE_WINDOW_MS, redo, sealHistory, undo } from './history';
import { loadProject, PROJECT_KEY, saveProject } from './persistence';
import { MAX_STEPS, type ProjectDoc } from './types';
import { validateProject } from './validate';

const steps = (doc: ProjectDoc, ch: string) => doc.patterns.find((p) => p.id === doc.activePatternId)!.steps[ch]!;

describe('komendy projektu', () => {
  const doc = createDefaultProject();
  const kick = doc.channels[0]!.id;

  it('przełączanie kroku nie zmienia oryginału', () => {
    const next = toggleStep(kick, 1).apply(doc);
    expect(steps(next, kick)[1]).toBe(100);
    expect(steps(doc, kick)[1]).toBe(0);
    expect(steps(toggleStep(kick, 1).apply(next), kick)[1]).toBe(0);
  });

  it('kroki poza zakresem są ignorowane', () => {
    expect(setStep(kick, 64, 100).apply(doc)).toBe(doc);
    expect(setStep(kick, -1, 100).apply(doc)).toBe(doc);
  });

  it('dodawanie i usuwanie kanału utrzymuje kroki we wszystkich patternach', () => {
    const added = addChannel({ name: 'Nowy', kind: 'snare' }, 'ch-x').apply(doc);
    expect(added.channels.at(-1)!.id).toBe('ch-x');
    expect(steps(added, 'ch-x')).toHaveLength(MAX_STEPS);
    const removed = removeChannel('ch-x').apply(added);
    expect(removed.channels.some((c) => c.id === 'ch-x')).toBe(false);
    expect(removed.patterns[0]!.steps['ch-x']).toBeUndefined();
  });

  it('parametry są przycinane do zakresu pokręteł', () => {
    const next = setChannelParam(kick, 'tune', 9999).apply(doc);
    expect(next.channels[0]!.params['tune']).toBe(90);
    const props = setChannelProps(kick, { volume: 50, pan: -5, name: '   ' }).apply(doc);
    expect(props.channels[0]!.volume).toBe(6);
    expect(props.channels[0]!.pan).toBe(-1);
    expect(props.channels[0]!.name).toBe(doc.channels[0]!.name);
  });

  it('tempo, swing i długość patternu', () => {
    expect(setBpm(500).apply(doc).bpm).toBe(240);
    expect(setBpm(10).apply(doc).bpm).toBe(40);
    expect(setSwing(130).apply(doc).swing).toBe(100);
    const short = setPatternLength(16).apply(doc);
    expect(short.patterns[0]!.length).toBe(16);
    expect(steps(short, kick)).toEqual(steps(doc, kick)); // skrócenie nie kasuje nut
  });

  it('wariant zmienia seed i jest powtarzalny', () => {
    const a = randomizeChannel(kick, 777).apply(doc);
    const b = randomizeChannel(kick, 777).apply(doc);
    expect(a.channels[0]!.seed).toBe(777);
    expect(a.channels[0]!.params).toEqual(b.channels[0]!.params);
  });

  it('czyszczenie, przesuwanie i kopiowanie taktu', () => {
    expect(steps(clearChannelSteps(kick).apply(doc), kick).every((v) => v === 0)).toBe(true);
    const moved = moveChannel(kick, 1).apply(doc);
    expect(moved.channels[1]!.id).toBe(kick);
    const one = setStep(kick, 3, 90).apply(clearChannelSteps(kick).apply(doc));
    const copied = copyFirstBarToAll(kick).apply(one);
    expect([3, 19, 35, 51].map((i) => steps(copied, kick)[i])).toEqual([90, 90, 90, 90]);
  });
});

describe('cofanie i ponawianie', () => {
  const doc = createDefaultProject();
  const kick = doc.channels[0]!.id;

  it('undo przywraca, redo ponawia, nowa zmiana kasuje redo', () => {
    let h = emptyHistory();
    let d = doc;
    ({ doc: d, history: h } = execute(d, h, toggleStep(kick, 1), 0));
    ({ doc: d, history: h } = execute(d, h, toggleStep(kick, 2), 5000));
    expect(h.past).toHaveLength(2);
    ({ doc: d, history: h } = undo(d, h));
    expect(steps(d, kick)[2]).toBe(0);
    expect(steps(d, kick)[1]).toBe(100);
    ({ doc: d, history: h } = redo(d, h));
    expect(steps(d, kick)[2]).toBe(100);
    ({ doc: d, history: h } = undo(d, h));
    ({ doc: d, history: h } = execute(d, h, toggleStep(kick, 3), 9000));
    expect(h.future).toHaveLength(0);
  });

  it('kręcenie pokrętłem to jeden krok cofania', () => {
    let h = emptyHistory();
    let d = doc;
    for (let i = 0; i < 30; i++) ({ doc: d, history: h } = execute(d, h, setChannelParam(kick, 'tune', 40 + i), i * 16));
    expect(h.past).toHaveLength(1);
    ({ doc: d } = undo(d, h));
    expect(d.channels[0]!.params['tune']).toBe(doc.channels[0]!.params['tune']);
  });

  it('łączenie kończy się po przerwie lub po puszczeniu pokrętła', () => {
    let h = emptyHistory();
    let d = doc;
    ({ doc: d, history: h } = execute(d, h, setChannelParam(kick, 'tune', 40), 0));
    ({ doc: d, history: h } = execute(d, h, setChannelParam(kick, 'tune', 41), MERGE_WINDOW_MS + 1));
    expect(h.past).toHaveLength(2);
    h = sealHistory(h);
    ({ history: h } = execute(d, h, setChannelParam(kick, 'tune', 42), MERGE_WINDOW_MS + 2));
    expect(h.past).toHaveLength(3);
  });

  it('komenda bez zmian nie trafia do historii', () => {
    const res = execute(doc, emptyHistory(), setStep(kick, 99, 100));
    expect(res.history.past).toHaveLength(0);
  });

  it('historia ma limit', () => {
    let h = emptyHistory();
    let d = doc;
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) ({ doc: d, history: h } = execute(d, h, toggleStep(kick, i % 64), i * 10_000));
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });

  it('undo/redo na pustej historii nic nie psuje', () => {
    expect(undo(doc, emptyHistory()).doc).toBe(doc);
    expect(redo(doc, emptyHistory()).doc).toBe(doc);
  });
});

describe('zapis i odczyt projektu', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  };

  it('zapisany projekt wczytuje się identycznie', () => {
    const s = memory();
    const doc = setSwing(30).apply(createDefaultProject());
    expect(saveProject(s, doc)).toBe(true);
    expect(loadProject(s)).toEqual(doc);
  });

  it('uszkodzony zapis daje null', () => {
    const s = memory();
    s.data.set(PROJECT_KEY, '{oops');
    expect(loadProject(s)).toBeNull();
    expect(validateProject({ version: 2 })).toBeNull();
    expect(validateProject(null)).toBeNull();
  });

  it('walidacja naprawia złe wartości i usuwa nieznane instrumenty', () => {
    const doc = createDefaultProject() as unknown as Record<string, unknown>;
    const broken = JSON.parse(JSON.stringify(doc)) as Record<string, any>;
    broken['bpm'] = 9999;
    broken['channels'][0].volume = 'głośno';
    broken['channels'].push({ id: 'x', kind: 'theremin' });
    broken['patterns'][0].steps['ch-kick'] = [1, 2, 'a'];
    const fixed = validateProject(broken)!;
    expect(fixed.bpm).toBe(240);
    expect(fixed.channels[0]!.volume).toBe(-6);
    expect(fixed.channels.some((c) => c.id === 'x')).toBe(false);
    expect(fixed.patterns[0]!.steps['ch-kick']).toHaveLength(MAX_STEPS);
    expect(fixed.patterns[0]!.steps['ch-kick']![2]).toBe(0);
  });
});

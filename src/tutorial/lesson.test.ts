import { describe, expect, it } from 'vitest';
import { addChannel, addClip, addNotes, duplicatePattern, setChannelMix, setChannelProps, setStep, updateNotes, type Command } from '../project/commands';
import { createPracticeProject } from '../project/defaultProject';
import { addTake, setVoiceSettings } from '../voice/commands';
import { VOICE_PRESETS } from '../voice/types';
import type { ProjectDoc } from '../project/types';
import { FIRST_BEAT } from './lessons/firstBeat';
import { LESSONS } from './lessons';
import { FACTORY_THEMES } from '../theme/themeStore';
import type { TutorialCtx } from './types';

/** Przechodzi lekcję tak, jak użytkownik: każdy krok najpierw NIE jest spełniony, po akcji — jest. */
describe('lekcja „Pierwszy bit”', () => {
  it('każdy krok kończy się dopiero po wykonaniu akcji, a cała lekcja kończy się eksportem', () => {
    let doc: ProjectDoc = createPracticeProject();
    const th = FACTORY_THEMES[0]!;
    const ctx: Omit<TutorialCtx, 'doc' | 'base'> = { playing: false, playMode: 'pattern', selectedChannelId: 'ch-kick', exported: false, workspace: 'compose', dialog: null, drawer: false, drawerTab: 'theme', theme: th, baseTheme: th, projectName: null, shownPanels: [] };
    const run = (...cmds: Command[]) => {
      for (const c of cmds) doc = c.apply(doc);
    };
    const n = (id: string, pitch: number, start: number, slide = false) => ({ id, pitch, start, length: 12, velocity: 100, ...(slide ? { slide } : {}) });

    const actions: Record<string, () => void> = {
      kick: () => run(setStep('ch-kick', 0, 100), setStep('ch-kick', 8, 100)),
      clap: () => run(setStep('ch-clap', 4, 100), setStep('ch-clap', 12, 100)),
      hat: () => run(...Array.from({ length: 8 }, (_, i) => setStep('ch-hat', i * 2, 100))),
      play: () => void (ctx.playing = true),
      open808: () => void (ctx.selectedChannelId = 'ch-808'),
      notes808: () => run(addNotes('ch-808', [n('a', 29, 0), n('b', 29, 48), n('c', 32, 96)])),
      glide: () => run(updateNotes('ch-808', [n('c', 32, 96, true)])),
      addMelody: () => run(addChannel({ name: 'Keys', kind: 'synth', params: {}, seed: 1, note: 60 }, 'ch-keys')),
      chords: () => run(addNotes('ch-keys', [60, 63, 67, 58, 62, 65].map((p, i) => n(`k${i}`, p, i < 3 ? 0 : 96)))),
      mixHat: () => run(setChannelProps('ch-hat', { volume: (doc.channels.find((c) => c.id === 'ch-hat')!.volume ?? 0) - 3 })),
      reverb: () => run(setChannelMix('ch-keys', { reverb: 0.4 })),
      copy: () => run(duplicatePattern('pat-1', 'pat-2'), setStep('ch-kick', 3, 100)),
      arrange: () =>
        run(...['pat-1', 'pat-1', 'pat-2', 'pat-1'].map((p, i) => addClip({ id: `c${i}`, patternId: p, track: 0, start: i * 16, length: 16 }))),
      song: () => {
        ctx.playing = false;
        ctx.playMode = 'song';
        ctx.playing = true;
      },
      vocal: () => run(setVoiceSettings((s) => VOICE_PRESETS.trap(s))),
      record: () => run(addTake({ id: 'voc-1', name: 'Nagranie 1', sampleRate: 44100, length: 44100 }, 0)),
      export: () => void (ctx.exported = true),
    };

    for (const step of FIRST_BEAT.steps) {
      if (!step.check) {
        expect(step.button, `krok ${step.id} bez warunku musi mieć przycisk`).toBeTruthy();
        continue;
      }
      const base = doc;
      expect(step.check({ ...ctx, doc, base }), `krok ${step.id} nie może być spełniony od razu`).toBe(false);
      const act = actions[step.id];
      expect(act, `brak akcji dla kroku ${step.id}`).toBeTruthy();
      act!();
      expect(step.check({ ...ctx, doc, base }), `krok ${step.id} po akcji`).toBe(true);
    }
    const ids = FIRST_BEAT.steps.map((s) => s.id);
    expect(ids.indexOf('export')).toBeGreaterThan(ids.indexOf('record'));
    expect(ids.at(-1)).toBe('done');
  });

  it('projekt ćwiczebny ma pustą perkusję i pustą playlistę', () => {
    const d = createPracticeProject();
    expect(d.channels.map((c) => c.id)).toEqual(['ch-kick', 'ch-clap', 'ch-hat', 'ch-808']);
    expect(Object.values(d.patterns[0]!.steps).every((s) => s.every((v) => v === 0))).toBe(true);
    expect(d.arrangement.clips).toEqual([]);
  });
});

describe('Centrum nauki', () => {
  it('każda lekcja ma unikalne kroki, opis i kończy się przyciskiem', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(l.description.length, l.id).toBeGreaterThan(10);
      expect(l.minutes).toBeGreaterThan(0);
      expect(new Set(l.steps.map((s) => s.id)).size, l.id).toBe(l.steps.length);
      for (const s of l.steps) {
        expect(!!s.check || !!s.button, `${l.id}/${s.id}: brak warunku i przycisku`).toBe(true);
        if (s.check && !s.button) expect(!!s.demo || s.id === 'record', `${l.id}/${s.id}: brak „Zrób to za mnie”`).toBe(true);
      }
      expect(l.steps.at(-1)!.button, l.id).toBeTruthy();
    }
  });
  it('projekty ćwiczebne lekcji są poprawne', () => {
    for (const l of LESSONS) {
      if (typeof l.practice !== 'function') continue;
      const d = l.practice();
      expect(d.channels.length, l.id).toBeGreaterThan(0);
      expect(d.patterns.length, l.id).toBeGreaterThan(0);
    }
  });
});

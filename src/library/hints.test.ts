import { describe, expect, it } from 'vitest';
import { setStep, type Command } from '../project/commands';
import { createPracticeProject } from '../project/defaultProject';
import type { ProjectDoc } from '../project/types';
import { HINT_PANELS, panelHint } from './hints';

const st = (doc: ProjectDoc) => ({ doc, playing: false, playMode: 'pattern' as const, selectedChannelId: 'ch-808' });

describe('podpowiedzi przy pracy', () => {
  it('sekwencer prowadzi krok po kroku: kick → clap → hi-hat → odsłuch', () => {
    let doc = createPracticeProject();
    const run = (...c: Command[]) => c.forEach((x) => (doc = x.apply(doc)));
    const none = new Set<string>();
    expect(panelHint('sequencer', st(doc), none)?.id).toBe('seq-empty');
    run(setStep('ch-kick', 0, 100), setStep('ch-kick', 8, 100));
    expect(panelHint('sequencer', st(doc), none)?.id).toBe('seq-snare');
    run(setStep('ch-clap', 4, 100), setStep('ch-clap', 12, 100));
    expect(panelHint('sequencer', st(doc), none)?.id).toBe('seq-hat');
    run(...[0, 2, 4, 6, 8, 10].map((i) => setStep('ch-hat', i, 100)));
    expect(panelHint('sequencer', st(doc), none)?.id).toBe('seq-play');
    expect(panelHint('sequencer', { ...st(doc), playing: true }, none)?.id).toBe('seq-808');
  });
  it('odhaczone podpowiedzi się nie powtarzają, każdy panel ma coś na start', () => {
    const doc = createPracticeProject();
    for (const p of HINT_PANELS) expect(panelHint(p, st(doc), new Set()), p).not.toBeNull();
    const first = panelHint('mixer', st(doc), new Set())!;
    expect(panelHint('mixer', st(doc), new Set([first.id]))?.id).not.toBe(first.id);
    expect(panelHint('nieznany', st(doc), new Set())).toBeNull();
  });
});

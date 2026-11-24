import { beforeEach, describe, expect, it } from 'vitest';
import { setBpm, toggleStep } from './commands';
import { createDefaultProject } from './defaultProject';
import { selectActivePattern, useProject } from './store';

describe('stan projektu', () => {
  beforeEach(() => useProject.getState().loadDoc(createDefaultProject()));

  it('ma startowy bit 140 BPM z dźwiękami', () => {
    const s = useProject.getState();
    expect(s.doc.bpm).toBe(140);
    expect(s.doc.channels.length).toBeGreaterThanOrEqual(5);
    expect(s.selectedChannelId).toBe(s.doc.channels[0]!.id);
  });

  it('dispatch + undo + redo przez magazyn', () => {
    const s = useProject.getState();
    const ch = s.doc.channels[0]!.id;
    const before = selectActivePattern(useProject.getState()).steps[ch]![1];
    s.dispatch(toggleStep(ch, 1));
    expect(selectActivePattern(useProject.getState()).steps[ch]![1]).not.toBe(before);
    useProject.getState().undo();
    expect(selectActivePattern(useProject.getState()).steps[ch]![1]).toBe(before);
    useProject.getState().redo();
    expect(selectActivePattern(useProject.getState()).steps[ch]![1]).not.toBe(before);
  });

  it('reset widoku zwiększa licznik', () => {
    const before = useProject.getState().layoutResetCounter;
    useProject.getState().requestLayoutReset();
    expect(useProject.getState().layoutResetCounter).toBe(before + 1);
  });

  it('play/stop', () => {
    useProject.getState().setPlaying(false);
    useProject.getState().togglePlaying();
    expect(useProject.getState().playing).toBe(true);
    useProject.getState().dispatch(setBpm(90));
    expect(useProject.getState().doc.bpm).toBe(90);
  });
});

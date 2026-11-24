import { describe, expect, it } from 'vitest';
import { useProject } from './store';

describe('stan projektu', () => {
  it('ma rozsądne wartości startowe', () => {
    const s = useProject.getState();
    expect(s.bpm).toBe(140);
    expect(s.workspace).toBe('compose');
  });

  it('reset widoku zwiększa licznik', () => {
    const before = useProject.getState().layoutResetCounter;
    useProject.getState().requestLayoutReset();
    expect(useProject.getState().layoutResetCounter).toBe(before + 1);
  });
});

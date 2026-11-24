import { describe, expect, it } from 'vitest';
import { keyToPitch } from './keyboardPiano';

describe('klawiatura jako pianino', () => {
  it('dolny rząd od C wybranej oktawy, górny oktawę wyżej', () => {
    expect(keyToPitch('KeyZ', 3)).toBe(48); // C3
    expect(keyToPitch('KeyS', 3)).toBe(49);
    expect(keyToPitch('KeyM', 3)).toBe(59);
    expect(keyToPitch('KeyQ', 3)).toBe(60); // C4
    expect(keyToPitch('KeyU', 3)).toBe(71);
    expect(keyToPitch('KeyA', 3)).toBeNull();
    expect(keyToPitch('KeyZ', 1)).toBe(24);
  });
});

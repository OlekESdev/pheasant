import { getEngine } from '../engine/engine';
import { getGenerator } from '../instruments/registry';
import { useProject } from '../project/store';
import { snapToScale } from '../project/theory';

// Klawiatura komputera jako pianino (układ jak w popularnych DAW).
// Dolny rząd: Z S X D C V G B H N J M , L . → C…E (od oktawy wybranej klawiszami − i =).
// Górny rząd: Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0 P → oktawę wyżej.

export const KEY_TO_SEMITONE: Record<string, number> = {
  KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11,
  Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
  KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23,
  KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28,
};

/** Wysokość dla klawisza (z uwzględnieniem oktawy i blokady skali). */
export function keyToPitch(code: string, octave: number): number | null {
  const semi = KEY_TO_SEMITONE[code];
  if (semi === undefined) return null;
  return (octave + 1) * 12 + semi;
}

const pressed = new Map<string, number>();

export function handlePianoKeyDown(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const s = useProject.getState();
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
    s.setKeyboardOctave(s.keyboardOctave - 1);
    return true;
  }
  if (e.code === 'Equal' || e.code === 'NumpadAdd') {
    s.setKeyboardOctave(s.keyboardOctave + 1);
    return true;
  }
  let pitch = keyToPitch(e.code, s.keyboardOctave);
  if (pitch === null) return false;
  if (e.repeat) return true;
  const ch = s.doc.channels.find((c) => c.id === s.selectedChannelId);
  if (!ch) return true;
  const gen = getGenerator(ch.kind);
  const sliceMode = gen.engine === 'sampler' && (ch.sample?.slices.length ?? 0) > 1;
  if (s.piano.lock && gen.tonal && !sliceMode) pitch = snapToScale(pitch, s.doc.key);
  const id = getEngine()?.noteOn(ch.id, Math.max(0, Math.min(127, pitch)), 0.9);
  if (id !== null && id !== undefined) pressed.set(e.code, id);
  return true;
}

export function handlePianoKeyUp(e: KeyboardEvent): boolean {
  const id = pressed.get(e.code);
  if (id === undefined) return false;
  pressed.delete(e.code);
  getEngine()?.noteOff(id);
  return true;
}

/** Puszcza wszystkie klawisze (np. gdy okno traci fokus). */
export function releaseAllPianoKeys(): void {
  for (const id of pressed.values()) getEngine()?.noteOff(id);
  pressed.clear();
}

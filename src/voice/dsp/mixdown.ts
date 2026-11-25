import type { VoiceClip } from '../types';

/** Długość osi wokalu w sekundach (koniec ostatniego klipu). */
export function timelineEnd(clips: readonly VoiceClip[]): number {
  return clips.reduce((m, c) => Math.max(m, c.start + c.duration), 0);
}

/**
 * Skleja klipy w jedną ścieżkę mono (od 0 s osi czasu), z rampami wejścia/wyjścia (krzywa równej mocy)
 * i głośnością klipu. Nakładające się klipy sumują się.
 */
export function mixdown(clips: readonly VoiceClip[], takes: ReadonlyMap<string, Float32Array>, sr: number): Float32Array {
  const out = new Float32Array(Math.ceil(timelineEnd(clips) * sr));
  for (const c of clips) {
    const src = takes.get(c.takeId);
    if (!src) continue;
    const from = Math.round(c.offset * sr);
    const len = Math.round(c.duration * sr);
    const at = Math.round(c.start * sr);
    const fi = Math.round(c.fadeIn * sr);
    const fo = Math.round(c.fadeOut * sr);
    const g = 10 ** (c.gain / 20);
    for (let i = 0; i < len; i++) {
      const o = at + i;
      if (o < 0 || o >= out.length) continue;
      let w = g;
      if (i < fi) w *= Math.sin(((i / fi) * Math.PI) / 2);
      if (i >= len - fo) w *= Math.sin((((len - i) / fo) * Math.PI) / 2);
      out[o]! += (src[from + i] ?? 0) * w;
    }
  }
  return out;
}

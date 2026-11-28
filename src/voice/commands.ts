// Komendy Voice Studio — wszystkie zmiany wokalu przechodzą przez historię projektu (Ctrl+Z / Ctrl+Y).

import type { Command } from '../project/commands';
import { newId } from '../project/ids';
import type { ProjectDoc } from '../project/types';
import { emptySession, fullOrder, type FxId, type VoiceClip, type VoiceSession, type VoiceSettings, type VoiceTake } from './types';
import { MAX_CLIPS, MAX_TAKES, MAX_VOICE_SEC } from './validate';

/** Najkrótszy fragment klipu (50 ms). */
export const MIN_CLIP = 0.05;

const session = (doc: ProjectDoc): VoiceSession => doc.voice ?? emptySession();
const withVoice = (doc: ProjectDoc, fn: (v: VoiceSession) => VoiceSession): ProjectDoc => ({ ...doc, voice: fn(session(doc)) });
const mapClip = (doc: ProjectDoc, id: string, fn: (c: VoiceClip, take: VoiceTake | undefined) => VoiceClip): ProjectDoc =>
  withVoice(doc, (v) => ({ ...v, clips: v.clips.map((c) => (c.id === id ? fn(c, v.takes.find((t) => t.id === c.takeId)) : c)) }));

const takeSec = (t: VoiceTake | undefined) => (t ? t.length / t.sampleRate : MAX_VOICE_SEC);

/** Dodaje nagranie i (od razu) klip z całym nagraniem w podanym miejscu osi. */
export const addTake = (take: VoiceTake, start: number, clipId = newId('vcl'), offset = 0): Command => ({
  label: 'Nowe nagranie',
  apply: (doc) =>
    withVoice(doc, (v) => {
      if (v.takes.length >= MAX_TAKES || v.clips.length >= MAX_CLIPS) return v;
      const off = Math.max(0, Math.min(offset, take.length / take.sampleRate - MIN_CLIP));
      const duration = take.length / take.sampleRate - off;
      const clip: VoiceClip = { id: clipId, takeId: take.id, offset: off, duration, start: Math.max(0, start), fadeIn: 0.005, fadeOut: 0.01, gain: 0 };
      return { ...v, takes: [...v.takes, take], clips: [...v.clips, clip] };
    }),
});

/** Zmiana ustawień obróbki (pokrętła łączą się w jeden krok cofania przez mergeKey). */
export const setVoiceSettings = (patch: (s: VoiceSettings) => VoiceSettings, label = 'Zmiana ustawień wokalu', mergeKey?: string): Command => ({
  label,
  ...(mergeKey ? { mergeKey } : {}),
  apply: (doc) => withVoice(doc, (v) => ({ ...v, settings: patch(v.settings) })),
});

export const setVoiceVolume = (db: number): Command => ({
  label: 'Głośność wokalu',
  mergeKey: 'voice-volume',
  apply: (doc) => withVoice(doc, (v) => ({ ...v, volume: Math.max(-40, Math.min(12, db)) })),
});

export const moveFx = (id: FxId, dir: -1 | 1): Command => ({
  label: 'Zmiana kolejności efektów',
  apply: (doc) =>
    withVoice(doc, (v) => {
      const order = fullOrder(v.settings.order);
      const i = order.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return v;
      [order[i], order[j]] = [order[j]!, order[i]!];
      return { ...v, settings: { ...v.settings, order } };
    }),
});

/** Dzieli klip w punkcie osi czasu (sekundy). */
export const splitClip = (id: string, at: number, newClipId = newId('vcl')): Command => ({
  label: 'Podział klipu',
  apply: (doc) =>
    withVoice(doc, (v) => {
      const c = v.clips.find((x) => x.id === id);
      if (!c || v.clips.length >= MAX_CLIPS) return v;
      const cut = at - c.start;
      if (cut < MIN_CLIP || c.duration - cut < MIN_CLIP) return v;
      const left: VoiceClip = { ...c, duration: cut, fadeOut: Math.min(0.005, cut / 2), fadeIn: Math.min(c.fadeIn, cut / 2) };
      const right: VoiceClip = { ...c, id: newClipId, offset: c.offset + cut, start: c.start + cut, duration: c.duration - cut, fadeIn: 0.005, fadeOut: Math.min(c.fadeOut, (c.duration - cut) / 2) };
      const clips = v.clips.flatMap((x) => (x.id === id ? [left, right] : [x]));
      return { ...v, clips };
    }),
});

/** Przycina początek (lewą krawędź) do pozycji `at` na osi — dźwięk zostaje na swoim miejscu. */
export const trimStart = (id: string, at: number): Command => ({
  label: 'Przycięcie klipu',
  mergeKey: `voice-trim-${id}`,
  apply: (doc) =>
    mapClip(doc, id, (c) => {
      const end = c.start + c.duration;
      const minStart = c.start - c.offset; // nie przed początkiem nagrania
      const s = Math.max(minStart, Math.max(0, Math.min(end - MIN_CLIP, at)));
      const duration = end - s;
      return { ...c, start: s, offset: c.offset + (s - c.start), duration, fadeIn: Math.min(c.fadeIn, duration / 2), fadeOut: Math.min(c.fadeOut, duration / 2) };
    }),
});

/** Przycina koniec (prawą krawędź) do pozycji `at` na osi. */
export const trimEnd = (id: string, at: number): Command => ({
  label: 'Przycięcie klipu',
  mergeKey: `voice-trim-${id}`,
  apply: (doc) =>
    mapClip(doc, id, (c, take) => {
      const maxEnd = c.start + (takeSec(take) - c.offset);
      const e = Math.max(c.start + MIN_CLIP, Math.min(maxEnd, at));
      const duration = e - c.start;
      return { ...c, duration, fadeIn: Math.min(c.fadeIn, duration / 2), fadeOut: Math.min(c.fadeOut, duration / 2) };
    }),
});

export const setFades = (id: string, fadeIn: number | null, fadeOut: number | null): Command => ({
  label: 'Wyciszenie klipu',
  mergeKey: `voice-fade-${id}`,
  apply: (doc) =>
    mapClip(doc, id, (c) => {
      const fi = fadeIn === null ? c.fadeIn : Math.max(0, Math.min(c.duration - c.fadeOut, fadeIn));
      const fo = fadeOut === null ? c.fadeOut : Math.max(0, Math.min(c.duration - fi, fadeOut));
      return { ...c, fadeIn: fi, fadeOut: fo };
    }),
});

export const moveClip = (id: string, start: number): Command => ({
  label: 'Przesunięcie klipu',
  mergeKey: `voice-move-${id}`,
  apply: (doc) => mapClip(doc, id, (c) => ({ ...c, start: Math.max(0, Math.min(MAX_VOICE_SEC - c.duration, start)) })),
});

export const setClipGain = (id: string, gain: number): Command => ({
  label: 'Głośność klipu',
  mergeKey: `voice-gain-${id}`,
  apply: (doc) => mapClip(doc, id, (c) => ({ ...c, gain: Math.max(-40, Math.min(12, gain)) })),
});

/** Usuwa klip; nagranie bez klipów też znika z projektu (plik zostaje w magazynie — cofnięcie je przywróci). */
export const deleteClip = (id: string): Command => ({
  label: 'Usunięcie klipu',
  apply: (doc) =>
    withVoice(doc, (v) => {
      const clips = v.clips.filter((c) => c.id !== id);
      const used = new Set(clips.map((c) => c.takeId));
      return { ...v, clips, takes: v.takes.filter((t) => used.has(t.id)) };
    }),
});

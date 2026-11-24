import { getGenerator } from '../instruments/registry';
import type { Channel } from '../project/types';

const LIMIT = 300;

/** Klucz dźwięku: ten sam klucz = identyczny dźwięk, więc renderujemy go tylko raz. */
export function soundKey(ch: Pick<Channel, 'kind' | 'params' | 'seed'>, midi: number): string {
  const gen = getGenerator(ch.kind);
  const params = gen.params.filter((s) => !s.playback).map((s) => (ch.params[s.id] ?? s.default).toFixed(4)).join(',');
  return `${ch.kind}|${ch.seed}|${gen.tonal ? midi : ''}|${params}`;
}

/** Pamięć wyrenderowanych dźwięków (najdawniej używane wypadają po przekroczeniu limitu). */
export class BufferCache {
  private readonly map = new Map<string, AudioBuffer>();

  constructor(private readonly ctx: BaseAudioContext) {}

  get(ch: Pick<Channel, 'kind' | 'params' | 'seed'>, midi: number): AudioBuffer {
    const key = soundKey(ch, midi);
    const hit = this.map.get(key);
    if (hit) {
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const data = getGenerator(ch.kind).render(ch.params, { sampleRate: this.ctx.sampleRate, seed: ch.seed, midi });
    const buffer = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
    buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    this.map.set(key, buffer);
    if (this.map.size > LIMIT) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    return buffer;
  }

  get size(): number {
    return this.map.size;
  }
}

import { renderLoop } from '../instruments/loops';
import { loadSample } from '../library/sampleStore';
import type { SampleSource } from '../project/types';

export function sourceKey(src: SampleSource): string {
  return src.type === 'loop' ? `loop|${src.style}|${src.seed}|${src.root}|${src.mode}|${src.bpm}|${src.bars}` : `import|${src.id}`;
}

/**
 * Bufory audio dla samplera: wygenerowane pętle (renderowane od ręki)
 * i pliki użytkownika (wczytywane z magazynu w tle).
 */
export class SampleBank {
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly reversed = new Map<string, AudioBuffer>();
  private readonly loading = new Map<string, Promise<AudioBuffer | null>>();
  private readonly failed = new Set<string>();

  constructor(private readonly ctx: BaseAudioContext) {}

  /** Bufor, jeśli jest gotowy; dla plików zaczyna wczytywanie i zwraca null. */
  get(src: SampleSource): AudioBuffer | null {
    const key = sourceKey(src);
    const hit = this.buffers.get(key);
    if (hit) return hit;
    if (src.type === 'loop') {
      const data = renderLoop(src, this.ctx.sampleRate);
      const buf = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
      buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
      this.buffers.set(key, buf);
      this.trim();
      return buf;
    }
    void this.ensure(src);
    return null;
  }

  /** Czeka, aż bufor będzie gotowy (dla edytora i dodawania pętli). */
  ensure(src: SampleSource): Promise<AudioBuffer | null> {
    const key = sourceKey(src);
    const hit = this.buffers.get(key);
    if (hit) return Promise.resolve(hit);
    if (src.type === 'loop') return Promise.resolve(this.get(src));
    if (this.failed.has(key)) return Promise.resolve(null);
    const pending = this.loading.get(key);
    if (pending) return pending;
    const p = (async () => {
      try {
        const stored = await loadSample(src.id);
        if (!stored) throw new Error('brak pliku');
        const buf = await this.ctx.decodeAudioData(stored.bytes.slice(0));
        this.buffers.set(key, buf);
        this.trim();
        return buf;
      } catch (err) {
        console.warn('Nie udało się wczytać próbki', src, err);
        this.failed.add(key);
        return null;
      } finally {
        this.loading.delete(key);
      }
    })();
    this.loading.set(key, p);
    return p;
  }

  /** Dodaje gotowy bufor (np. zaraz po imporcie pliku). */
  put(src: SampleSource, buf: AudioBuffer): void {
    this.buffers.set(sourceKey(src), buf);
    this.failed.delete(sourceKey(src));
  }

  /** Odwrócona kopia bufora (do kawałków grających od tyłu). */
  getReversed(src: SampleSource): AudioBuffer | null {
    const key = sourceKey(src);
    const hit = this.reversed.get(key);
    if (hit) return hit;
    const buf = this.get(src);
    if (!buf) return null;
    const rev = this.ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c).slice().reverse();
      rev.copyToChannel(d, c);
    }
    this.reversed.set(key, rev);
    return rev;
  }

  private trim(): void {
    while (this.buffers.size > 24) {
      const oldest = this.buffers.keys().next().value;
      if (oldest === undefined) break;
      this.buffers.delete(oldest);
      this.reversed.delete(oldest);
    }
  }
}

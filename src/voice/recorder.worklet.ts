// Nagrywanie mikrofonu w wątku audio: próbki trafiają do pliku co do jednej, start w zadanym momencie zegara audio.
declare const sampleRate: number;
declare const currentTime: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

const CHUNK = 8192;
const METER = 1024;

class VoiceRecorder extends AudioWorkletProcessor {
  private recording = false;
  private startAt = 0;
  private buf = new Float32Array(CHUNK);
  private fill = 0;
  private peak = 0;
  private clip = false;
  private count = 0;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ type: 'start'; at: number } | { type: 'stop' }>) => {
      if (e.data.type === 'start') {
        this.recording = true;
        this.startAt = e.data.at;
        this.fill = 0;
      } else {
        this.flush();
        this.recording = false;
        this.port.postMessage({ type: 'done' });
      }
    };
  }

  private flush(): void {
    if (this.fill === 0) return;
    const out = this.buf.slice(0, this.fill);
    this.port.postMessage({ type: 'chunk', data: out }, [out.buffer]);
    this.fill = 0;
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const ch = inputs[0]?.[0];
    const n = outputs[0]?.[0]?.length ?? 128;
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      const a = Math.abs(ch[i]!);
      if (a > this.peak) this.peak = a;
      if (a >= 0.999) this.clip = true;
    }
    this.count += ch.length;
    if (this.count >= METER) {
      this.port.postMessage({ type: 'level', peak: this.peak, clip: this.clip });
      this.peak = 0;
      this.clip = false;
      this.count = 0;
    }
    if (this.recording) {
      // pierwsza próbka dokładnie w chwili startAt
      const skip = Math.max(0, Math.min(n, Math.round((this.startAt - currentTime) * sampleRate)));
      for (let i = skip; i < ch.length; i++) {
        this.buf[this.fill++] = ch[i]!;
        if (this.fill === CHUNK) this.flush();
      }
    }
    return true;
  }
}

registerProcessor('sb-voice-recorder', VoiceRecorder);

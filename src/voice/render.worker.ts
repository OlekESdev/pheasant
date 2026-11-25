// Wątek roboczy: liczy obróbkę wokalu w tle, żeby interfejs i odtwarzanie bitu się nie zacinały.
import { postProcess, preProcess } from './dsp/chain';
import type { VoiceSettings } from './types';

interface Req {
  id: number;
  mixId: number;
  mix?: Float32Array;
  sr: number;
  settings: VoiceSettings;
}

let mix: Float32Array = new Float32Array(0);
let mixId = -1;
let preKey = '';
let pre: Float32Array = new Float32Array(0);

self.onmessage = (e: MessageEvent<Req>) => {
  const r = e.data;
  try {
    if (r.mix) {
      mix = r.mix;
      mixId = r.mixId;
    }
    if (r.mixId !== mixId) throw new Error('brak nagrania');
    const s = r.settings;
    const key = `${mixId}|${JSON.stringify([s.denoise, s.gate, s.tune])}`;
    if (key !== preKey) {
      pre = preProcess(mix, r.sr, s);
      preKey = key;
    }
    let [l, rr] = postProcess(pre, r.sr, s);
    if (l.buffer === pre.buffer || l.buffer === mix.buffer) l = l.slice();
    if (rr.buffer === pre.buffer || rr.buffer === mix.buffer) rr = rr.slice();
    (self as unknown as Worker).postMessage({ id: r.id, l, r: rr }, [l.buffer, rr.buffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: r.id, error: String(err) });
  }
};

import { Biquad } from './dsp/biquad';
import { mulberry32, type Rng } from './dsp/random';
import { midiToFreq, normalize, sanitize } from './dsp/util';

// Generator ORYGINALNYCH pętli do cięcia (soul, chór, smyczki, lo-fi piano, gitara).
// Wszystko powstaje z syntezy, więc nie ma cudzych praw autorskich.

export type LoopStyleId = 'soul' | 'choir' | 'strings' | 'lofi' | 'guitar';

export interface LoopSpec {
  style: LoopStyleId;
  seed: number;
  /** Tonika 0…11. */
  root: number;
  mode: 'minor' | 'major';
  bpm: number;
  bars: number;
}

const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };
const PROGRESSIONS = {
  minor: [
    [0, 5, 2, 6],
    [0, 3, 6, 5],
    [0, 6, 5, 4],
    [5, 6, 0, 0],
    [0, 3, 4, 0],
    [3, 0, 6, 5],
  ],
  major: [
    [0, 4, 5, 3],
    [0, 5, 3, 4],
    [3, 4, 0, 5],
    [0, 3, 0, 4],
    [5, 3, 0, 4],
    [1, 4, 0, 0],
  ],
};

function degreePitch(spec: LoopSpec, degree: number, octaveBase: number): number {
  const scale = SCALE[spec.mode];
  const oct = Math.floor(degree / 7);
  const d = ((degree % 7) + 7) % 7;
  return octaveBase + spec.root + oct * 12 + scale[d]!;
}

/** Akord (stopnie skali co tercję) w okolicy C4–C5. */
function chord(spec: LoopSpec, degree: number, size: number): number[] {
  const base = 48;
  const pitches = Array.from({ length: size }, (_, i) => degreePitch(spec, degree + i * 2, base));
  // przenieś w zakres ~F3–F5, żeby akordy nie skakały
  return pitches.map((p) => (p < 53 ? p + 12 : p > 79 ? p - 12 : p));
}

type Voice = (out: Float32Array, sr: number, startSample: number, lengthSec: number, freq: number, vel: number, rng: Rng) => void;

/** Elektryczne pianino (FM): ciepłe, z „dzwonkiem” na ataku. */
const epiano: Voice = (out, sr, s0, len, f, vel, rng) => {
  const n = Math.min(out.length - s0, Math.floor((len + 1.2) * sr));
  let pc = rng(), pm = rng(), pb = rng();
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const rel = t > len ? Math.exp(-(t - len) / 0.15) : 1;
    const env = Math.exp(-t / 1.8) * rel;
    const index = 0.4 + 2.2 * Math.exp(-t / 0.25);
    pm += f / sr;
    pb += (f * 14) / sr;
    const mod = Math.sin(2 * Math.PI * pm) * index + Math.sin(2 * Math.PI * pb) * 0.25 * Math.exp(-t / 0.03);
    pc += f / sr;
    const trem = 1 + 0.08 * Math.sin(2 * Math.PI * 4.5 * t);
    out[s0 + i]! += Math.sin(2 * Math.PI * pc + mod) * env * vel * 0.32 * trem;
  }
};

/** Pianino z kilku harmonicznych z lekką nieharmonicznością i uderzeniem młoteczka. */
const piano: Voice = (out, sr, s0, len, f, vel, rng) => {
  const n = Math.min(out.length - s0, Math.floor((len + 1.5) * sr));
  const relStart = Math.floor(len * sr);
  const relMul = Math.exp(-1 / (0.25 * sr));
  // Każda harmoniczna jako oscylator rekurencyjny (bez Math.sin w pętli) z wykładniczym zanikiem.
  const ks: { y1: number; y2: number; c: number; amp: number; decay: number }[] = [];
  for (let k = 1; k <= 7; k++) {
    const fk = f * k * Math.sqrt(1 + 0.0004 * k * k);
    if (fk > sr / 2.2) break;
    const w = (2 * Math.PI * fk) / sr;
    const ph = rng() * 2 * Math.PI;
    ks.push({ y1: Math.sin(ph - w), y2: Math.sin(ph - 2 * w), c: 2 * Math.cos(w), amp: 1 / k ** 1.3, decay: Math.exp(-(0.6 + k * 0.45) / sr) });
  }
  let rel = 1;
  let hammerEnv = 0.15;
  const hammerMul = Math.exp(-1 / (0.004 * sr));
  for (let i = 0; i < n; i++) {
    let x = 0;
    for (const o of ks) {
      const y = o.c * o.y1 - o.y2;
      o.y2 = o.y1;
      o.y1 = y;
      o.amp *= o.decay;
      x += y * o.amp;
    }
    x += (rng() * 2 - 1) * hammerEnv;
    hammerEnv *= hammerMul;
    if (i > relStart) rel *= relMul;
    out[s0 + i]! += x * rel * vel * 0.3;
  }
};

/** Piła z prostym ograniczeniem aliasingu (polyBLEP). */
function blepSaw(phase: number, dt: number): number {
  let v = 2 * phase - 1;
  if (phase < dt) {
    const t = phase / dt;
    v -= t + t - t * t - 1;
  } else if (phase > 1 - dt) {
    const t = (phase - 1) / dt;
    v -= t * t + t + t + 1;
  }
  return v;
}

/** Zespół pił (smyczki/chór): kilka rozstrojonych oscylatorów z powolnym atakiem i vibrato. */
function ensemble(attack: number, voices: number, detuneCents: number, level: number): Voice {
  return (out, sr, s0, len, f, vel, rng) => {
    const n = Math.min(out.length - s0, Math.floor((len + 0.6) * sr));
    const ph = Array.from({ length: voices }, () => rng());
    const det = Array.from({ length: voices }, (_, k) => 2 ** (((k / Math.max(1, voices - 1) - 0.5) * 2 * detuneCents) / 1200));
    const vibPh = rng() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const att = Math.min(1, t / attack);
      const rel = t > len ? Math.exp(-(t - len) / 0.25) : 1;
      const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * t + vibPh) * Math.min(1, t / 0.6);
      let x = 0;
      for (let k = 0; k < voices; k++) {
        const fk = f * det[k]! * vib;
        const dt = fk / sr;
        ph[k] = (ph[k]! + dt) % 1;
        x += blepSaw(ph[k]!, dt);
      }
      out[s0 + i]! += (x / voices) * att * rel * vel * level;
    }
  };
}

/** Szarpana struna (Karplus-Strong). */
const pluck: Voice = (out, sr, s0, len, f, vel, rng) => {
  const period = Math.max(2, Math.round(sr / f));
  const buf = new Float32Array(period);
  for (let i = 0; i < period; i++) buf[i] = rng() * 2 - 1;
  const n = Math.min(out.length - s0, Math.floor((len + 1.2) * sr));
  let idx = 0;
  let prev = 0;
  const damp = 0.996;
  for (let i = 0; i < n; i++) {
    const cur = buf[idx]!;
    const next = buf[(idx + 1) % period]!;
    const v = damp * 0.5 * (cur + next);
    buf[idx] = v;
    idx = (idx + 1) % period;
    const t = i / sr;
    const rel = t > len ? Math.exp(-(t - len) / 0.2) : 1;
    // łagodny dolnoprzepustowy na wyjściu
    prev = prev + 0.55 * (cur - prev);
    out[s0 + i]! += prev * rel * vel * 0.45;
  }
};

/** Szum płyty winylowej: trzaski i cichy szum. */
function addVinyl(out: Float32Array, sr: number, rng: Rng, amount: number): void {
  const lp = new Biquad(sr, 'lowpass', 5000, 0.7);
  for (let i = 0; i < out.length; i++) {
    let x = lp.process(rng() * 2 - 1) * 0.012 * amount;
    if (rng() < 0.0006 * amount) x += (rng() * 2 - 1) * 0.25 * amount;
    out[i]! += x;
  }
}

/** Lekkie „pływanie” taśmy (wow & flutter) przez zmienne opóźnienie. */
function tapeWobble(src: Float32Array, sr: number, depthMs: number, rate: number): Float32Array {
  const out = new Float32Array(src.length);
  const depth = (depthMs / 1000) * sr;
  for (let i = 0; i < src.length; i++) {
    const d = depth * (1 + Math.sin((2 * Math.PI * rate * i) / sr)) + 0.3 * depth * Math.sin((2 * Math.PI * 6.1 * i) / sr);
    const pos = i - d;
    const i0 = Math.floor(pos);
    const fr = pos - i0;
    const a = src[i0] ?? 0;
    const b = src[i0 + 1] ?? 0;
    out[i] = a + (b - a) * fr;
  }
  return out;
}

function filterInPlace(buf: Float32Array, f: Biquad): void {
  for (let i = 0; i < buf.length; i++) buf[i] = f.process(buf[i]!);
}

/** Długość pętli w sekundach. */
export const loopDuration = (spec: Pick<LoopSpec, 'bpm' | 'bars'>) => (spec.bars * 4 * 60) / spec.bpm;

export function renderLoop(spec: LoopSpec, sampleRate: number): Float32Array {
  const sr = sampleRate;
  const rng = mulberry32(spec.seed * 7919 + spec.root * 31 + (spec.mode === 'major' ? 1 : 0));
  const beat = 60 / spec.bpm;
  const total = loopDuration(spec);
  const loopLen = Math.ceil(total * sr);
  // Bufor z zapasem na wybrzmienie: ogon z końca dokładamy potem na początek, więc pętla łączy się bez przerwy.
  const out = new Float32Array(loopLen + Math.ceil(LOOP_TAIL_SEC * sr));
  const progs = PROGRESSIONS[spec.mode];
  const prog = progs[Math.floor(rng() * progs.length)]!;
  const chordsCount = Math.max(2, spec.bars * 2);
  const chordLen = total / chordsCount;
  const at = (sec: number) => Math.min(loopLen - 1, Math.max(0, Math.round(sec * sr)));

  for (let c = 0; c < chordsCount; c++) {
    const degree = prog[c % prog.length]!;
    const t0 = c * chordLen;
    switch (spec.style) {
      case 'soul': {
        const notes = chord(spec, degree, 4);
        // uderzenie akordu + synkopowane powtórzenie, lekko rozstrzelone w czasie (jak palce)
        const hits = [0, beat * 1.5];
        for (const h of hits) {
          notes.forEach((p, k) => epiano(out, sr, at(t0 + h + k * 0.008), (h === 0 ? beat * 1.4 : beat * 0.45), midiToFreq(p), h === 0 ? 0.9 : 0.6, rng));
        }
        epiano(out, sr, at(t0), chordLen * 0.9, midiToFreq(degreePitch(spec, degree, 36)), 0.8, rng);
        if (rng() < 0.7) {
          const top = degreePitch(spec, degree + 4 + Math.floor(rng() * 3), 60);
          epiano(out, sr, at(t0 + beat * (rng() < 0.5 ? 1 : 0.75)), beat * 0.5, midiToFreq(top), 0.5, rng);
        }
        break;
      }
      case 'choir': {
        const choir = ensemble(0.35, 3, 14, 0.4);
        chord(spec, degree, 3).forEach((p) => choir(out, sr, at(t0), chordLen * 0.95, midiToFreq(p), 0.8, rng));
        break;
      }
      case 'strings': {
        const str = ensemble(0.22, 4, 18, 0.35);
        chord(spec, degree, 4).forEach((p) => str(out, sr, at(t0), chordLen * 0.97, midiToFreq(p), 0.8, rng));
        str(out, sr, at(t0), chordLen * 0.97, midiToFreq(degreePitch(spec, degree, 36)), 0.6, rng);
        break;
      }
      case 'lofi': {
        const notes = chord(spec, degree, 4);
        notes.forEach((p, k) => piano(out, sr, at(t0 + k * 0.012), beat * 1.6, midiToFreq(p), 0.75, rng));
        piano(out, sr, at(t0), chordLen * 0.8, midiToFreq(degreePitch(spec, degree, 36)), 0.6, rng);
        // krótka melodia na ósemkach
        for (let e = 0; e < 4; e++) {
          if (rng() < 0.45) continue;
          const p = degreePitch(spec, degree + 2 * Math.floor(rng() * 4), 60);
          piano(out, sr, at(t0 + beat * (0.5 + e * 0.5)), beat * 0.45, midiToFreq(p), 0.55, rng);
        }
        break;
      }
      case 'guitar': {
        const notes = chord(spec, degree, 4);
        const order = rng() < 0.5 ? [0, 1, 2, 3, 2, 1, 0, 2] : [0, 2, 1, 3, 0, 2, 1, 3];
        const eighths = Math.round(chordLen / (beat / 2));
        for (let e = 0; e < eighths; e++) {
          const p = notes[order[e % order.length]! % notes.length]!;
          pluck(out, sr, at(t0 + e * (beat / 2)), beat * 0.9, midiToFreq(p - 12), 0.8 - 0.1 * (e % 2), rng);
        }
        break;
      }
    }
  }

  let result: Float32Array = out;
  switch (spec.style) {
    case 'soul':
      filterInPlace(result, new Biquad(sr, 'lowpass', 4200, 0.7));
      filterInPlace(result, new Biquad(sr, 'lowshelf', 200, 0.7, 2));
      result = tapeWobble(result, sr, 1.2, 0.4);
      addVinyl(result, sr, rng, 1);
      break;
    case 'choir': {
      // formanty samogłoski „aa”
      const f1 = new Biquad(sr, 'bandpass', 730, 4);
      const f2 = new Biquad(sr, 'bandpass', 1090, 5);
      const f3 = new Biquad(sr, 'bandpass', 2440, 6);
      const lp = new Biquad(sr, 'lowpass', 6000, 0.7);
      const shaped = new Float32Array(result.length);
      for (let i = 0; i < result.length; i++) {
        const x = result[i]!;
        shaped[i] = lp.process(f1.process(x) * 1.0 + f2.process(x) * 0.6 + f3.process(x) * 0.35 + x * 0.12);
      }
      result = shaped;
      break;
    }
    case 'strings':
      filterInPlace(result, new Biquad(sr, 'lowpass', 3200, 0.7));
      break;
    case 'lofi':
      filterInPlace(result, new Biquad(sr, 'lowpass', 3000, 0.7));
      filterInPlace(result, new Biquad(sr, 'highpass', 90, 0.7));
      result = tapeWobble(result, sr, 2, 0.55);
      addVinyl(result, sr, rng, 1.4);
      break;
    case 'guitar':
      filterInPlace(result, new Biquad(sr, 'highpass', 80, 0.7));
      break;
  }
  return normalize(sanitize(foldTail(result, loopLen)));
}

/** Zapas na wybrzmienie nut z końca pętli (sekundy). */
const LOOP_TAIL_SEC = 2.5;

/** Ogon za końcem pętli dodany do jej początku: koniec przechodzi w początek płynnie, bez cięcia i wyciszenia. */
export function foldTail(buf: Float32Array, loopLen: number): Float32Array {
  const out = buf.slice(0, loopLen);
  for (let i = loopLen; i < buf.length; i++) out[(i - loopLen) % loopLen]! += buf[i]!;
  return out;
}

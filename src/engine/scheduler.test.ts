import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../instruments/dsp/random';
import { advance, startState, stepDuration, swingOffset, type StepEvent } from './scheduler';

const LOOKAHEAD = 0.12;

/** Symuluje pracę zegara z nierównymi odstępami (jak prawdziwy timer w przeglądarce). */
function simulate(seconds: number, bpm: number, swing: number, length: number, seed = 1, maxGap = 0.06) {
  const rng = mulberry32(seed);
  let state = startState(0.1, bpm);
  const events: StepEvent[] = [];
  let now = 0;
  while (now < seconds) {
    const res = advance(state, now + LOOKAHEAD, { bpm, swing, length });
    events.push(...res.events);
    state = res.state;
    now += 0.01 + rng() * maxGap; // 10…70 ms między tyknięciami
  }
  return events;
}

describe('planowanie kroków', () => {
  it('szesnastka przy 120 BPM trwa 125 ms', () => {
    expect(stepDuration(120)).toBeCloseTo(0.125, 12);
  });

  it('5 minut przy 140 BPM: każdy krok dokładnie raz i w idealnym czasie', () => {
    const bpm = 140;
    const events = simulate(300, bpm, 0, 64);
    const dur = stepDuration(bpm);
    expect(events.length).toBeGreaterThan(Math.floor(300 / dur) - 2);
    events.forEach((e, k) => {
      expect(e.position).toBe(k % 64);
      expect(Math.abs(e.time - (0.1 + k * dur))).toBeLessThan(1e-9);
    });
  });

  it('nierówny zegar nie zmienia wyniku (ten sam rytm przy różnych drganiach)', () => {
    const a = simulate(60, 95, 30, 32, 1, 0.02);
    const b = simulate(60, 95, 30, 32, 99, 0.09);
    const n = Math.min(a.length, b.length);
    expect(n).toBeGreaterThan(300);
    for (let i = 0; i < n; i++) expect(b[i]).toEqual(a[i]);
  });

  it('kroki są planowane z wyprzedzeniem, nigdy po czasie', () => {
    const rng = mulberry32(3);
    let state = startState(0.1, 140);
    let now = 0;
    while (now < 120) {
      const res = advance(state, now + LOOKAHEAD, { bpm: 140, swing: 50, length: 16 });
      for (const e of res.events) expect(e.time).toBeGreaterThanOrEqual(now);
      state = res.state;
      now += 0.01 + rng() * 0.08; // przerwy krótsze niż wyprzedzenie
    }
  });

  it('swing opóźnia tylko nieparzyste kroki', () => {
    expect(swingOffset(0, 120, 100)).toBe(0);
    expect(swingOffset(1, 120, 100)).toBeCloseTo(0.125 / 3, 12);
    expect(swingOffset(3, 120, 50)).toBeCloseTo(0.125 / 6, 12);
    const ev = advance(startState(0, 120), 0.3, { bpm: 120, swing: 100, length: 16 }).events;
    expect(ev.map((e) => e.position)).toEqual([0, 1, 2]);
    expect(ev[1]!.time).toBeCloseTo(0.125 + 0.125 / 3, 12);
  });

  it('zmiana tempa w trakcie gry jest płynna (bez przeskoku i bez dublowania)', () => {
    let state = startState(0, 120);
    const first = advance(state, 1, { bpm: 120, swing: 0, length: 16 });
    state = first.state;
    expect(first.events).toHaveLength(8);
    const second = advance(state, 2, { bpm: 60, swing: 0, length: 16 });
    expect(second.events[0]!.time).toBeCloseTo(1, 12);
    expect(second.events[0]!.position).toBe(8);
    expect(second.events[1]!.time - second.events[0]!.time).toBeCloseTo(0.25, 12);
  });

  it('pętla wraca na początek patternu, także po skróceniu w trakcie gry', () => {
    let res = advance(startState(0, 120), 2.3, { bpm: 120, swing: 0, length: 16 });
    expect(res.events.map((e) => e.position).slice(14, 18)).toEqual([14, 15, 0, 1]);
    res = advance({ ...res.state, position: 40 }, 2.6, { bpm: 120, swing: 0, length: 16 });
    expect(res.events[0]!.position).toBe(40 % 16);
  });

  it('po długiej przerwie (uśpienie) nie planuje lawiny kroków', () => {
    const res = advance(startState(0, 240), 3600, { bpm: 240, swing: 0, length: 64 });
    expect(res.events.length).toBeLessThanOrEqual(256);
  });
});

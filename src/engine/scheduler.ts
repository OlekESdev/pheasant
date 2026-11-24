// Czysta logika planowania kroków (bez Web Audio), żeby dało się ją dokładnie przetestować.

/** Długość jednego kroku (szesnastki) w sekundach. */
export const stepDuration = (bpm: number): number => 60 / bpm / 4;

/** Opóźnienie co drugiego kroku przez swing. 100 % = rytm triolowy (shuffle). */
export function swingOffset(position: number, bpm: number, swing: number): number {
  return position % 2 === 1 ? (Math.min(100, Math.max(0, swing)) / 100) * (stepDuration(bpm) / 3) : 0;
}

export interface SchedulerState {
  /** Czas (zegar audio) punktu odniesienia; od niego liczymy kolejne kroki bez kumulacji błędów. */
  anchorTime: number;
  /** Tempo obowiązujące od punktu odniesienia. */
  anchorBpm: number;
  /** Ile kroków minęło od punktu odniesienia. */
  count: number;
  /** Pozycja następnego kroku w patternie. */
  position: number;
}

export interface TimingParams {
  bpm: number;
  swing: number;
  /** Długość patternu w krokach. */
  length: number;
}

export interface StepEvent {
  position: number;
  /** Czas odtworzenia (z swingiem) na zegarze audio. */
  time: number;
}

export function startState(startTime: number, bpm: number, position = 0): SchedulerState {
  return { anchorTime: startTime, anchorBpm: bpm, count: 0, position };
}

/** Czas siatki (bez swingu) następnego kroku. */
export function nextGridTime(s: SchedulerState): number {
  return s.anchorTime + s.count * stepDuration(s.anchorBpm);
}

/**
 * Zwraca wszystkie kroki, których czas siatki wypada przed `until`, oraz nowy stan.
 * Zmiana tempa w trakcie gry przestawia punkt odniesienia, więc rytm płynnie przyspiesza lub zwalnia.
 */
export function advance(state: SchedulerState, until: number, p: TimingParams): { events: StepEvent[]; state: SchedulerState } {
  let s = state;
  if (p.bpm !== s.anchorBpm) s = { anchorTime: nextGridTime(s), anchorBpm: p.bpm, count: 0, position: s.position };
  let position = s.position % p.length;
  let count = s.count;
  const events: StepEvent[] = [];
  const dur = stepDuration(s.anchorBpm);
  // Bezpiecznik: nigdy więcej niż 256 kroków naraz (np. po długim uśpieniu komputera).
  for (let guard = 0; guard < 256; guard++) {
    const grid = s.anchorTime + count * dur;
    if (grid >= until) break;
    events.push({ position, time: grid + swingOffset(position, s.anchorBpm, p.swing) });
    count++;
    position = (position + 1) % p.length;
  }
  return { events, state: { ...s, count, position } };
}

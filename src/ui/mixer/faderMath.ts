// Fader: pozycja 0…1 ↔ dB. 0,707 = 0 dB, góra = +6 dB, dół = cisza (−60 dB).
export const FADER_MIN_DB = -60;
export const FADER_MAX_DB = 6;

export function faderToDb(pos: number): number {
  const p = Math.min(1, Math.max(0, pos));
  if (p <= 0) return FADER_MIN_DB;
  return Math.max(FADER_MIN_DB, Math.min(FADER_MAX_DB, 20 * Math.log10(2 * p * p)));
}

export function dbToFader(db: number): number {
  if (db <= FADER_MIN_DB) return 0;
  return Math.min(1, Math.sqrt(10 ** (Math.min(FADER_MAX_DB, db) / 20) / 2));
}

/** Pozycja na skali miernika (0 = dół, 1 = góra) dla poziomu w dBFS. */
export const METER_FLOOR = -48;
export const METER_TOP = 6;
export function meterPos(level: number): number {
  if (level <= 0) return 0;
  const db = 20 * Math.log10(level);
  return Math.min(1, Math.max(0, (db - METER_FLOOR) / (METER_TOP - METER_FLOOR)));
}

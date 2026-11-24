// Odczyty mierników miksera (szczyt, RMS, redukcja). Zmieniają się ~20 razy na sekundę,
// więc nie trafiają do stanu Reacta: interfejs rysuje je na canvasie w jednej pętli.

export interface MeterReading {
  peakL: number;
  peakR: number;
  rmsL: number;
  rmsR: number;
  /** Redukcja kompresora/limitera w dB. */
  gr: number;
  /** Czas (performance.now) ostatniego przekroczenia 0 dBFS. */
  clipAt: number;
  /** Tylko master. */
  lufsM?: number;
  lufsS?: number;
  lufsI?: number;
}

export const meterBus = new Map<string, MeterReading>();

export function updateMeter(id: string, r: Omit<MeterReading, 'clipAt'> & { clipped?: boolean }): void {
  const prev = meterBus.get(id);
  const over = r.clipped ?? Math.max(r.peakL, r.peakR) > 1;
  meterBus.set(id, { ...r, clipAt: over ? performance.now() : (prev?.clipAt ?? 0) });
}

/** Identyfikatory pasków nie-kanałowych. */
export const busMeterId = (group: string) => `group:${group}`;
export const MASTER_METER = 'master';

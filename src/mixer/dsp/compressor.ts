// Kompresor (detekcja szczytowa, miękkie kolano), wspólny dla kanałów, grup i mastera.

export interface CompressorSettings {
  /** Próg w dBFS. */
  threshold: number;
  ratio: number;
  /** Czasy w sekundach. */
  attack: number;
  release: number;
  /** Wzmocnienie wyrównujące w dB. */
  makeup: number;
  /** Szerokość kolana w dB. */
  knee?: number;
}

export class Compressor {
  private gr = 0; // bieżąca redukcja w dB (dodatnia)
  private atk = 0;
  private rel = 0;
  private s: Required<CompressorSettings> = { threshold: 0, ratio: 1, attack: 0.01, release: 0.12, makeup: 0, knee: 6 };
  private makeupGain = 1;

  constructor(private readonly sampleRate: number) {
    this.set(this.s);
  }

  set(s: CompressorSettings): void {
    this.s = { knee: 6, ...s };
    this.atk = 1 - Math.exp(-1 / (Math.max(1e-4, s.attack) * this.sampleRate));
    this.rel = 1 - Math.exp(-1 / (Math.max(1e-3, s.release) * this.sampleRate));
    this.makeupGain = 10 ** (s.makeup / 20);
  }

  /** Statyczna charakterystyka: o ile dB ściszyć sygnał o poziomie `levelDb`. */
  static gainReduction(levelDb: number, threshold: number, ratio: number, knee: number): number {
    const over = levelDb - threshold;
    const slope = 1 - 1 / ratio;
    if (knee > 0 && Math.abs(over) <= knee / 2) return (slope * (over + knee / 2) ** 2) / (2 * knee);
    return over > 0 ? over * slope : 0;
  }

  /** Zwraca mnożnik wzmocnienia dla próbki o szczycie `peak` (max |L|,|R|). */
  process(peak: number): number {
    const levelDb = 20 * Math.log10(peak + 1e-9);
    const target = Compressor.gainReduction(levelDb, this.s.threshold, this.s.ratio, this.s.knee);
    this.gr += (target - this.gr) * (target > this.gr ? this.atk : this.rel);
    return 10 ** (-this.gr / 20) * this.makeupGain;
  }

  /** Aktualna redukcja w dB. */
  get reduction(): number {
    return this.gr;
  }

  reset(): void {
    this.gr = 0;
  }
}

/** Ustawienia kompresora dla pokrętła „Comp” 0…1 (więcej = mocniej). */
export function compFromAmount(amount: number): CompressorSettings {
  const a = Math.min(1, Math.max(0, amount));
  return { threshold: -a * 28, ratio: 1 + a * 5, attack: 0.008, release: 0.12, makeup: a * 8 };
}

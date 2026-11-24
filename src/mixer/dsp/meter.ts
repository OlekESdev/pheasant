/** Zbiera szczyt i RMS dla L/P między kolejnymi odczytami. */
export class LevelMeter {
  private pl = 0;
  private pr = 0;
  private sl = 0;
  private sr = 0;
  private n = 0;

  add(l: number, r: number): void {
    const al = Math.abs(l);
    const ar = Math.abs(r);
    if (al > this.pl) this.pl = al;
    if (ar > this.pr) this.pr = ar;
    this.sl += l * l;
    this.sr += r * r;
    this.n++;
  }

  take(): { peakL: number; peakR: number; rmsL: number; rmsR: number } {
    const n = Math.max(1, this.n);
    const out = { peakL: this.pl, peakR: this.pr, rmsL: Math.sqrt(this.sl / n), rmsR: Math.sqrt(this.sr / n) };
    this.pl = this.pr = this.sl = this.sr = 0;
    this.n = 0;
    return out;
  }
}

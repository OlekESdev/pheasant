// Bramka szumów / ekspander: ścisza dźwięk poniżej progu (np. szum między frazami).

export interface GateOptions {
  /** Próg w dBFS. */
  threshold: number;
  /** 1 = nic, 2…4 ekspander, ≥ 20 bramka. */
  ratio: number;
  /** Maksymalne ściszenie w dB. */
  range: number;
  /** Czasy w milisekundach. */
  attack: number;
  release: number;
}

export function gate(x: Float32Array, sr: number, o: GateOptions): Float32Array {
  const out = new Float32Array(x.length);
  const envA = 1 - Math.exp(-1 / (0.001 * sr)); // szybki detektor szczytu
  const envR = 1 - Math.exp(-1 / (0.05 * sr));
  const gA = 1 - Math.exp(-1 / (Math.max(0.1, o.attack) * 0.001 * sr));
  const gR = 1 - Math.exp(-1 / (Math.max(1, o.release) * 0.001 * sr));
  // krótkie „wyprzedzenie” (2 ms), żeby nie ścinać ataku spółgłosek
  const look = Math.round(0.002 * sr);
  let env = 0;
  let grDb = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[Math.min(x.length - 1, i + look)] ?? 0);
    env += (a - env) * (a > env ? envA : envR);
    const lvl = 20 * Math.log10(env + 1e-9);
    const target = lvl < o.threshold ? Math.min(o.range, (o.threshold - lvl) * (o.ratio - 1)) : 0;
    grDb += (target - grDb) * (target < grDb ? gA : gR);
    out[i] = (x[i] ?? 0) * 10 ** (-grDb / 20);
  }
  return out;
}

// Jedna pętla rysowania dla wszystkich mierników (zamiast osobnej na każdy pasek).
type Draw = (now: number) => void;
const draws = new Set<Draw>();
let raf = 0;

function loop(now: number) {
  for (const d of draws) d(now);
  raf = draws.size ? requestAnimationFrame(loop) : 0;
}

export function registerDraw(d: Draw): () => void {
  draws.add(d);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => {
    draws.delete(d);
  };
}

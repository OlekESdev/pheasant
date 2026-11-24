// Zegar w osobnym wątku (Web Worker): tyka równo nawet wtedy, gdy interfejs jest zajęty rysowaniem.
// Kod workera jest wbudowany jako tekst, bo program działa z dysku (bez serwera).

const WORKER_SOURCE = `
let id = null;
onmessage = (e) => {
  if (e.data === 'start') { if (id === null) id = setInterval(() => postMessage('tick'), 20); }
  else if (e.data === 'stop') { if (id !== null) { clearInterval(id); id = null; } }
};
`;

export class Clock {
  private worker: Worker | null = null;
  private fallback: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly onTick: () => void) {}

  start(): void {
    if (!this.worker && !this.fallback) {
      try {
        const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
        this.worker = new Worker(url);
        URL.revokeObjectURL(url);
        this.worker.onmessage = () => this.onTick();
      } catch {
        this.worker = null;
        this.fallback = setInterval(() => this.onTick(), 20);
        return;
      }
    }
    this.worker?.postMessage('start');
  }

  stop(): void {
    this.worker?.postMessage('stop');
    if (this.fallback) {
      clearInterval(this.fallback);
      this.fallback = null;
    }
  }
}

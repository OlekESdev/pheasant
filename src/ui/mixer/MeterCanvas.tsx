import { useEffect, useRef } from 'react';
import { meterBus } from '../../project/meters';
import { token } from '../../theme/applyTheme';
import { meterPos } from './faderMath';
import { registerDraw } from './meterLoop';

const W = 18;

/** Miernik stereo: RMS (słupek), szczyt (kreska), zatrzymanie szczytu, redukcja (pomarańczowa) i lampka przesteru. */
export function MeterCanvas({ id, height, showGr = true }: { id: string; height: number; showGr?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const hold = { l: 0, r: 0, t: 0 };
    let smooth = { l: 0, r: 0, pl: 0, pr: 0 };
    return registerDraw((now) => {
      const cv = ref.current;
      if (!cv) return;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== W * dpr || cv.height !== height * dpr) {
        cv.width = W * dpr;
        cv.height = height * dpr;
      }
      const g = cv.getContext('2d');
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const m = meterBus.get(id);
      const fall = 0.82;
      smooth = {
        l: Math.max(m?.rmsL ?? 0, smooth.l * fall),
        r: Math.max(m?.rmsR ?? 0, smooth.r * fall),
        pl: Math.max(m?.peakL ?? 0, smooth.pl * 0.9),
        pr: Math.max(m?.peakR ?? 0, smooth.pr * 0.9),
      };
      if (smooth.pl > hold.l || now - hold.t > 1500) hold.l = smooth.pl;
      if (smooth.pr > hold.r || now - hold.t > 1500) hold.r = smooth.pr;
      if (smooth.pl >= hold.l || smooth.pr >= hold.r) hold.t = now;

      const bg = token('component.meter.bg') || '#1a1b1f';
      const ok = token('component.meter.fill') || '#3ecf8e';
      const warn = token('component.meter.warn') || '#f5c451';
      const clip = token('component.meter.clip') || '#ff5468';
      const H = height;
      const top = 4;
      const span = H - top;
      g.clearRect(0, 0, W, H);
      const bars: [number, number, number, number][] = [
        [1, smooth.l, smooth.pl, hold.l],
        [W / 2 + 1, smooth.r, smooth.pr, hold.r],
      ];
      for (const [x, rms, pk, hd] of bars) {
        const bw = W / 2 - 2;
        g.fillStyle = bg;
        g.fillRect(x, top, bw, span);
        const yr = top + span * (1 - meterPos(rms));
        const grad = g.createLinearGradient(0, top + span, 0, top);
        grad.addColorStop(0, ok);
        grad.addColorStop(0.7, ok);
        grad.addColorStop(0.83, warn);
        grad.addColorStop(0.89, clip);
        g.fillStyle = grad;
        g.fillRect(x, yr, bw, top + span - yr);
        const yp = top + span * (1 - meterPos(pk));
        g.fillRect(x, yp, bw, 1.5);
        const yh = top + span * (1 - meterPos(hd));
        g.fillStyle = hd > 1 ? clip : (token('semantic.text.secondary') || '#a7acb4');
        g.fillRect(x, yh, bw, 1);
      }
      // 0 dBFS
      const y0 = top + span * (1 - meterPos(1));
      g.fillStyle = token('semantic.text.muted') || '#5a5f69';
      g.fillRect(0, y0, W, 1);
      // lampka przesteru
      const clipped = m && now - m.clipAt < 1500;
      g.fillStyle = clipped ? clip : bg;
      g.fillRect(1, 0, W - 2, 3);
      // redukcja kompresora / limitera
      if (showGr && m && m.gr > 0.3) {
        g.fillStyle = token('semantic.accent.base') || '#ff7a2f';
        const h = Math.min(span, (m.gr / 24) * span);
        g.fillRect(W / 2 - 1, top, 2, h);
      }
    });
  }, [id, height, showGr]);
  return <canvas ref={ref} className="meter-canvas" style={{ width: W, height }} aria-hidden="true" />;
}

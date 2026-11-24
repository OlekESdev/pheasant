import { useEffect, useRef, useState } from 'react';
import { pl } from '../../locale/pl';
import { Modal } from '../file/FileDialogs';
import { fold } from '../palette/search';
import { allTerms, explain } from './glossary';

export function GlossaryDialog({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const list = allTerms().filter((t) => !q || fold(`${t.term} ${t.text}`).includes(fold(q)));
  return (
    <Modal title={pl.help.glossaryTitle} onClose={onClose}>
      <p className="modal__text modal__text--muted">{pl.help.glossaryHint}</p>
      <label className="field field--sm">
        <input autoFocus placeholder={pl.help.glossarySearch} value={q} onChange={(e) => setQ(e.currentTarget.value)} />
      </label>
      <dl className="glossary">
        {list.map((t) => (
          <div key={t.term} className="glossary__row">
            <dt>{t.term}</dt>
            <dd>{t.text}</dd>
          </div>
        ))}
      </dl>
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose}>
          {pl.export.close}
        </button>
      </div>
    </Modal>
  );
}

const SKIP = 'input, textarea, select, canvas, .driver-popover, .glossary, .glossary-tip, .modal';

/** Dymek ze słowniczka po najechaniu na angielski termin (np. Kick, Swing, Reverb). */
export function GlossaryTip() {
  const [tip, setTip] = useState<{ term: string; text: string; style: React.CSSProperties } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const over = (e: PointerEvent) => {
      if (timer.current) clearTimeout(timer.current);
      const el = e.target;
      if (!(el instanceof HTMLElement) || el.children.length > 0 || el.closest(SKIP)) {
        setTip(null);
        return;
      }
      const hit = explain(el.textContent ?? '');
      if (!hit) {
        setTip(null);
        return;
      }
      timer.current = setTimeout(() => {
        const r = el.getBoundingClientRect();
        const left = Math.min(window.innerWidth - 300, Math.max(8, r.left));
        const above = r.bottom + 140 > window.innerHeight;
        setTip({ ...hit, style: above ? { left, bottom: window.innerHeight - r.top + 8 } : { left, top: r.bottom + 8 } });
      }, 650);
    };
    const hide = () => {
      if (timer.current) clearTimeout(timer.current);
      setTip(null);
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerdown', hide);
    window.addEventListener('blur', hide);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerdown', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);

  if (!tip) return null;
  return (
    <div className="glossary-tip" role="tooltip" style={tip.style}>
      <b>{tip.term}</b>
      <span>{tip.text}</span>
    </div>
  );
}

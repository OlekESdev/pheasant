import { useState } from 'react';
import { pl } from '../../locale/pl';
import { ADJUST_RANGES, colorParts, getToken, setAccent, setToken, withHex } from '../../theme/adjust';
import { allThemes, currentAdjust, editTheme, renameTheme, setActiveTheme, setAdjust, useTheme } from '../../theme/themeStore';
import type { ThemeAdjust, ThemeFile } from '../../theme/types';

type Layer = 'primitive' | 'semantic' | 'component';

const COLORS: { label: string; layer: Layer; path: string }[] = [
  { label: pl.settings.bgApp, layer: 'primitive', path: 'color.gray.1000' },
  { label: pl.settings.bgPanel, layer: 'primitive', path: 'color.gray.950' },
  { label: pl.settings.bgRaised, layer: 'primitive', path: 'color.gray.900' },
  { label: pl.settings.text1, layer: 'primitive', path: 'color.gray.100' },
  { label: pl.settings.text2, layer: 'primitive', path: 'color.gray.300' },
  { label: pl.settings.ok, layer: 'primitive', path: 'color.green' },
  { label: pl.settings.warn, layer: 'primitive', path: 'color.yellow' },
  { label: pl.settings.danger, layer: 'primitive', path: 'color.red' },
];

function Swatch({ theme, label, layer, path, onPick }: { theme: ThemeFile; label: string; layer: Layer; path: string; onPick: (hex: string) => void }) {
  const value = getToken(theme, layer, path) ?? '';
  const parts = colorParts(value);
  if (!parts) return null;
  return (
    <label className="swatch" title={value}>
      <input type="color" value={parts.hex} onChange={(e) => onPick(e.currentTarget.value)} />
      <span>{label}</span>
    </label>
  );
}

function Slider({ label, hint, value, range, step, format, onChange }: { label: string; hint?: string; value: number; range: readonly [number, number]; step: number; format: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="slider" title={hint}>
      <span className="slider__label">
        {label}
        <b>{format(value)}</b>
      </span>
      <input type="range" min={range[0]} max={range[1]} step={step} value={value} onChange={(e) => onChange(Number(e.currentTarget.value))} onDoubleClick={() => onChange(label === pl.settings.blur ? value : 1)} />
    </label>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function ThemeEditor() {
  const current = useTheme((s) => s.current);
  useTheme((s) => s.user); // odśwież listę po wczytaniu plików
  const adjust: ThemeAdjust = currentAdjust();
  const [name, setName] = useState<string | null>(null);

  const pick = (layer: Layer, path: string) => (hex: string) => editTheme((t) => setToken(t, layer, path, withHex(getToken(t, layer, path) ?? hex, hex)));

  return (
    <div className="theme-editor">
      <section>
        <h3>{pl.settings.themes}</h3>
        <div className="theme-list">
          {allThemes().map((t) => (
            <button key={t.id} type="button" className={`theme-card${t.id === current.id ? ' is-active' : ''}`} onClick={() => setActiveTheme(t.id)} aria-pressed={t.id === current.id}>
              <span className="theme-card__dots" aria-hidden="true">
                {['color.gray.1000', 'color.gray.900', 'color.accent.500', 'color.gray.100'].map((p) => (
                  <i key={p} style={{ background: getToken(t, 'primitive', p) ?? 'transparent' }} />
                ))}
              </span>
              {t.name}
            </button>
          ))}
        </div>
        <p className="settings__note">{pl.settings.copyNote}</p>
        <label className="field field--sm">
          <span>{pl.settings.name}</span>
          <input
            value={name ?? current.name}
            maxLength={60}
            onFocus={() => setName(current.name)}
            onChange={(e) => setName(e.currentTarget.value)}
            onBlur={() => {
              if (name !== null && name.trim() && name !== current.name) renameTheme(name);
              setName(null);
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </label>
      </section>

      <section>
        <h3>{pl.settings.sizes}</h3>
        <Slider label={pl.settings.density} hint={pl.settings.densityHint} value={adjust.density} range={ADJUST_RANGES.density} step={0.05} format={pct} onChange={(v) => setAdjust({ density: v })} />
        <Slider label={pl.settings.radius} value={adjust.radius} range={ADJUST_RANGES.radius} step={0.1} format={pct} onChange={(v) => setAdjust({ radius: v })} />
        <Slider label={pl.settings.text} value={adjust.text} range={ADJUST_RANGES.text} step={0.05} format={pct} onChange={(v) => setAdjust({ text: v })} />
        <label className="check" title={pl.settings.blurHint}>
          <input type="checkbox" checked={adjust.blurOn} onChange={(e) => setAdjust({ blurOn: e.currentTarget.checked })} />
          {pl.settings.blurOn}
        </label>
        {adjust.blurOn && <Slider label={pl.settings.blur} value={adjust.blur} range={ADJUST_RANGES.blur} step={1} format={(v) => `${v} px`} onChange={(v) => setAdjust({ blur: v })} />}
        <label className="check">
          <input type="checkbox" checked={adjust.reduceMotion} onChange={(e) => setAdjust({ reduceMotion: e.currentTarget.checked })} />
          {pl.settings.reduceMotion}
        </label>
      </section>

      <section>
        <h3>{pl.settings.colors}</h3>
        <div className="swatches">
          <Swatch theme={current} label={pl.settings.accent} layer="primitive" path="color.accent.500" onPick={(hex) => editTheme((t) => setAccent(t, hex))} />
          {COLORS.map((c) => (
            <Swatch key={c.path} theme={current} label={c.label} layer={c.layer} path={c.path} onPick={pick(c.layer, c.path)} />
          ))}
        </div>
        {(getToken(current, 'primitive', 'color.backdrop') ?? '').includes('gradient') && (
          <>
            <h4>{pl.settings.backdrop}</h4>
            <div className="swatches swatches--row">
              {['backdrop-1', 'backdrop-2', 'backdrop-3', 'backdrop-base'].map((k) => (
                <Swatch key={k} theme={current} label="" layer="primitive" path={`color.${k}`} onPick={pick('primitive', `color.${k}`)} />
              ))}
            </div>
          </>
        )}
        <h4>{pl.settings.channelColors}</h4>
        <div className="swatches swatches--row">
          {Array.from({ length: 8 }, (_, i) => (
            <Swatch key={i} theme={current} label="" layer="primitive" path={`color.channel.${i + 1}`} onPick={pick('primitive', `color.channel.${i + 1}`)} />
          ))}
        </div>
      </section>

      {window.beatmaker?.themes && (
        <section>
          <button type="button" className="button" onClick={() => void window.beatmaker?.themes.showFolder()}>
            {pl.settings.folder}
          </button>
          <p className="settings__note">{pl.settings.folderHint}</p>
        </section>
      )}
    </div>
  );
}

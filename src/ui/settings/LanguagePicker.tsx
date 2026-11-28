import { pl } from '../../locale/pl';
import { LANG, LANGS, storeLang, type Lang } from '../../locale/lang';
import { flushAutosave } from '../../project/files';

const NAMES: Record<Lang, string> = { pl: '🇵🇱 Polski', en: '🇬🇧 English' };

/** Zmienia język: zapisuje bit i uruchamia okno od nowa w nowym języku. */
export async function switchLanguage(lang: Lang): Promise<void> {
  if (lang === LANG) return;
  try {
    await flushAutosave();
  } catch {
    // projekt i tak zapisze się w pamięci programu przed przeładowaniem
  }
  storeLang(lang);
  const api = window.beatmaker?.settings;
  if (api?.reload) {
    // projekt trafia do pamięci programu przed przeładowaniem (zdarzenie beforeunload)
    await api.reload();
    return;
  }
  window.location.reload();
}

export function LanguagePicker() {
  return (
    <section className="lang-picker">
      <h3>{pl.settings.language}</h3>
      <div className="segment" role="group" aria-label={pl.settings.language}>
        {LANGS.map((l) => (
          <button key={l} type="button" className={`segment__item${l === LANG ? ' is-active' : ''}`} aria-pressed={l === LANG} onClick={() => void switchLanguage(l)}>
            {NAMES[l]}
          </button>
        ))}
      </div>
      <p className="settings__note">{pl.settings.languageHint}</p>
    </section>
  );
}

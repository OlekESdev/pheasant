// Język interfejsu: wybierany w Ustawieniach, zapamiętany w pamięci programu.
// Zmiana języka uruchamia okno od nowa (projekt jest zapisywany przed przeładowaniem).

export type Lang = 'pl' | 'en';
export const LANGS: readonly Lang[] = ['pl', 'en'];
export const LANG_KEY = 'sb.lang';

function readLang(): Lang {
  try {
    return globalThis.localStorage?.getItem(LANG_KEY) === 'en' ? 'en' : 'pl';
  } catch {
    return 'pl';
  }
}

/** Bieżący język (ustalony przy starcie). */
export const LANG: Lang = readLang();

/** Tekst w bieżącym języku: t('po polsku', 'in English'). */
export function t<T>(plText: T, enText: T): T {
  return LANG === 'en' ? enText : plText;
}

/** Zapisuje język i przeładowuje okno (wywołujący najpierw zapisuje projekt). */
export function storeLang(lang: Lang): void {
  try {
    globalThis.localStorage?.setItem(LANG_KEY, lang);
  } catch {
    // brak pamięci przeglądarki
  }
}

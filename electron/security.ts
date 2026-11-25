// Czyste funkcje bezpieczeństwa (bez importu Electrona), żeby dało się je testować.

/** Protokoły, które okno programu może ładować. Wszystko inne (http, https, ws, ftp...) jest blokowane. */
export const ALLOWED_PROTOCOLS: readonly string[] = ['file:', 'data:', 'blob:', 'devtools:'];

/** Zwraca true, jeśli adres jest lokalny i wolno go załadować. Program działa w pełni offline. */
export function isAllowedUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (!ALLOWED_PROTOCOLS.includes(url.protocol)) return false;
  // file:// tylko bez hosta (np. file://serwer/udział to zasób sieciowy Windows).
  if (url.protocol === 'file:' && url.host !== '') return false;
  return true;
}

/** Ustawienia okna wymagane przez zasady bezpieczeństwa projektu. */
export const SECURE_WEB_PREFERENCES = {
  contextIsolation: true,
  nodeIntegration: false,
  nodeIntegrationInWorker: false,
  nodeIntegrationInSubFrames: false,
  sandbox: true,
  webSecurity: true,
  allowRunningInsecureContent: false,
  experimentalFeatures: false,
  webviewTag: false,
  spellcheck: false,
} as const;

/**
 * Jedyne dopuszczone uprawnienie: mikrofon (sam dźwięk, bez kamery) dla lokalnego okna programu — do Voice Studio.
 * `mediaTypes` pochodzi z prośby okna; pusta lista albo „video” oznacza odmowę.
 */
export function isAllowedMediaRequest(permission: string, url: string, mediaTypes: readonly string[] | undefined): boolean {
  if (permission !== 'media') return false;
  if (!url.startsWith('file://') || !isAllowedUrl(url)) return false;
  return !!mediaTypes && mediaTypes.length > 0 && mediaTypes.every((t) => t === 'audio');
}

/** Sprawdzenie uprawnienia (np. przy wyliczaniu mikrofonów): tylko dźwięk i tylko z lokalnego okna. */
export function isAllowedMediaCheck(permission: string, origin: string, mediaType: string | undefined): boolean {
  return permission === 'media' && mediaType === 'audio' && (origin === 'file://' || origin.startsWith('file://'));
}

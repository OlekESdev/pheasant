import { describe, expect, it } from 'vitest';
import { isAllowedUrl, SECURE_WEB_PREFERENCES } from './security';

describe('blokada sieci', () => {
  it('przepuszcza pliki lokalne', () => {
    expect(isAllowedUrl('file:///C:/Users/x/beat-maker/dist/index.html')).toBe(true);
    expect(isAllowedUrl('blob:file:///1234')).toBe(true);
    expect(isAllowedUrl('data:audio/wav;base64,AAAA')).toBe(true);
  });

  it('blokuje każdy adres sieciowy', () => {
    for (const u of [
      'https://example.com',
      'http://localhost:5173',
      'ws://127.0.0.1',
      'wss://x.y',
      'ftp://a.b',
      'file://serwer/udzial/plik.wav',
      'nie-adres',
      '',
    ]) {
      expect(isAllowedUrl(u), u).toBe(false);
    }
  });

  it('okno ma utwardzone ustawienia', () => {
    expect(SECURE_WEB_PREFERENCES.contextIsolation).toBe(true);
    expect(SECURE_WEB_PREFERENCES.nodeIntegration).toBe(false);
    expect(SECURE_WEB_PREFERENCES.sandbox).toBe(true);
  });
});

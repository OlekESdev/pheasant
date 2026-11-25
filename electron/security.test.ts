import { describe, expect, it } from 'vitest';
import { isAllowedUrl, SECURE_WEB_PREFERENCES, isAllowedMediaCheck, isAllowedMediaRequest } from './security';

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

describe('mikrofon dla Voice Studio', () => {
  it('pozwala tylko na dźwięk z lokalnego okna', () => {
    expect(isAllowedMediaRequest('media', 'file:///C:/app/dist/index.html', ['audio'])).toBe(true);
    expect(isAllowedMediaRequest('media', 'file:///C:/app/dist/index.html', ['audio', 'video'])).toBe(false);
    expect(isAllowedMediaRequest('media', 'file:///C:/app/dist/index.html', ['video'])).toBe(false);
    expect(isAllowedMediaRequest('media', 'file:///C:/app/dist/index.html', [])).toBe(false);
    expect(isAllowedMediaRequest('media', 'https://evil.example/', ['audio'])).toBe(false);
    expect(isAllowedMediaRequest('geolocation', 'file:///x', ['audio'])).toBe(false);
    expect(isAllowedMediaRequest('notifications', 'file:///x', undefined)).toBe(false);
    expect(isAllowedMediaCheck('media', 'file://', 'audio')).toBe(true);
    expect(isAllowedMediaCheck('media', 'file://', 'video')).toBe(false);
    expect(isAllowedMediaCheck('media', 'https://x.pl', 'audio')).toBe(false);
  });
});

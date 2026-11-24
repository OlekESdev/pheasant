/// <reference types="vite/client" />

/** API udostępniane przez preload (electron/preload.ts). */
interface BeatMakerApi {
  readonly apiVersion: 1;
  readonly platform: string;
}

interface Window {
  beatmaker?: BeatMakerApi;
}

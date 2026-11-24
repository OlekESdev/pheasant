/** Jedna gałąź tokenów: wartości tekstowe albo zagnieżdżone grupy. */
export interface TokenGroup {
  [key: string]: string | TokenGroup;
}

/** Motyw = jeden plik JSON z trzema warstwami tokenów. */
export interface ThemeFile {
  id: string;
  name: string;
  colorScheme: 'dark' | 'light';
  /** Surowe wartości: paleta, skala odstępów, czcionki. */
  primitive: TokenGroup;
  /** Znaczenie: „tło panelu”, „tekst główny”. Odwołuje się do warstwy primitive przez {primitive.x.y}. */
  semantic: TokenGroup;
  /** Konkretne elementy interfejsu. Odwołuje się do semantic lub primitive. */
  component: TokenGroup;
}

export type TokenLayer = 'primitive' | 'semantic' | 'component';

export const LAYER_PREFIX: Record<TokenLayer, string> = {
  primitive: 'p',
  semantic: 's',
  component: 'c',
};

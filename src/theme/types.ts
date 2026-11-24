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
  /** Motyw fabryczny, z którego powstał (punkt odniesienia dla suwaków edytora). */
  base?: string;
  /** Pozycje suwaków edytora (wartości tokenów są już w warstwach powyżej). */
  adjust?: ThemeAdjust;
}

/** Suwaki edytora motywu. */
export interface ThemeAdjust {
  /** Gęstość: odstępy i wysokości elementów (0,8…1,25). */
  density: number;
  /** Zaokrąglenia narożników (0…2). */
  radius: number;
  /** Rozmiar tekstu (0,85…1,3). */
  text: number;
  /** Siła rozmycia w pikselach (0…40). */
  blur: number;
  blurOn: boolean;
  reduceMotion: boolean;
}

export type TokenLayer = 'primitive' | 'semantic' | 'component';

export const LAYER_PREFIX: Record<TokenLayer, string> = {
  primitive: 'p',
  semantic: 's',
  component: 'c',
};

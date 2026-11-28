import type { PlayMode } from '../engine/sequence';
import type { PanelId, WorkspaceId } from '../project/store';
import type { ProjectDoc } from '../project/types';
import type { ThemeFile } from '../theme/types';

/** Stan, na podstawie którego krok lekcji sprawdza, czy zadanie jest wykonane. */
export interface TutorialCtx {
  doc: ProjectDoc;
  /** Projekt w chwili rozpoczęcia kroku (do porównań „czy coś się zmieniło”). */
  base: ProjectDoc;
  playing: boolean;
  playMode: PlayMode;
  selectedChannelId: string | null;
  /** Czy od początku kroku udał się eksport WAV. */
  exported: boolean;
  workspace: WorkspaceId;
  /** Otwarte okno dialogowe (np. 'palette', 'ideas') albo null. */
  dialog: string | null;
  drawer: boolean;
  drawerTab: string;
  /** Motyw teraz i w chwili rozpoczęcia kroku. */
  theme: ThemeFile;
  baseTheme: ThemeFile;
  projectName: string | null;
  /** Panele pokazane od początku kroku (np. po kliknięciu „Moje bity”). */
  shownPanels: readonly PanelId[];
}

/** Krok lekcji jako dane: co podświetlić, co powiedzieć, kiedy uznać za wykonany. */
export interface LessonStep {
  id: string;
  /** Selektor CSS podświetlanego elementu; brak = okienko na środku. */
  target?: string;
  title: string;
  text: string;
  /** Krok bez zadania: przechodzi się przyciskiem. */
  button?: string;
  /** Panel lub przestrzeń, które trzeba pokazać na początku kroku. */
  panel?: PanelId;
  workspace?: WorkspaceId;
  /** Przygotowanie na starcie kroku (np. wybór narzędzia), żeby polecenie dało się od razu wykonać. */
  onEnter?: () => void;
  check?: (ctx: TutorialCtx) => boolean;
  /** „Zrób to za mnie”: program sam wykonuje zadanie kroku (pokazując, gdzie kliknął). */
  demo?: () => void | Promise<void>;
  /** Krok do swobodnego próbowania: bez przyciemnienia reszty okna. */
  free?: boolean;
}

export interface Lesson {
  id: string;
  title: string;
  /** Emoji na karcie lekcji. */
  icon: string;
  /** Jedno zdanie: czego się nauczysz. */
  description: string;
  /** Przybliżony czas w minutach. */
  minutes: number;
  /**
   * Projekt ćwiczebny: funkcja tworząca projekt albo 'none' (lekcja działa na bieżącym projekcie,
   * np. wygląd programu). Domyślnie pusty projekt ćwiczebny z perkusją i 808.
   */
  practice?: (() => ProjectDoc) | 'none';
  /** Nazwa pliku projektu ćwiczebnego. */
  practiceName?: string;
  steps: LessonStep[];
}

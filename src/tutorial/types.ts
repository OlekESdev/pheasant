import type { PlayMode } from '../engine/sequence';
import type { PanelId, WorkspaceId } from '../project/store';
import type { ProjectDoc } from '../project/types';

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
}

export interface Lesson {
  id: string;
  title: string;
  steps: LessonStep[];
}

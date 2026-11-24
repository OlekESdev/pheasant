// Wszystkie teksty interfejsu w jednym miejscu. Terminy muzyczne zostają po angielsku.
export const pl = {
  app: {
    name: 'Słuchaj Bażancie',
    offline: 'Tryb offline',
    stage: 'Etap 1 · szkielet',
  },
  topbar: {
    workspaces: 'Przestrzenie robocze',
    compose: 'Compose',
    arrange: 'Arrange',
    mix: 'Mix',
    resetLayout: 'Reset widoku',
    resetLayoutHint: 'Przywraca domyślne ułożenie paneli',
    comingSoon: 'Dostępne w etapie 6',
  },
  panels: {
    browser: {
      title: 'Przeglądarka',
      body: 'Tu znajdziesz dźwięki: kicki, snare’y, hi-haty, 808 i więcej. Kliknięcie od razu odtworzy dźwięk.',
      stage: 2,
    },
    sequencer: {
      title: 'Step sequencer',
      body: 'Tu klikasz kratki, żeby zbudować rytm perkusji. Każda kratka to jedno uderzenie.',
      stage: 2,
    },
    pianoRoll: {
      title: 'Piano roll',
      body: 'Tu rysujesz melodie, akordy i linię 808. Skala jest pilnowana, więc nie trafisz w fałszywą nutę.',
      stage: 3,
    },
    playlist: {
      title: 'Playlist',
      body: 'Tu układasz patterny w czasie i budujesz cały utwór: intro, zwrotkę, refren.',
      stage: 5,
    },
    mixer: {
      title: 'Mixer',
      body: 'Tu ustawiasz głośność i brzmienie każdego dźwięku. Każdy nowy dźwięk sam dostanie tu kanał.',
      stage: 4,
    },
  },
  placeholder: {
    comingInStage: (n: number) => `Pojawi się w etapie ${n}`,
  },
} as const;

export type Locale = typeof pl;

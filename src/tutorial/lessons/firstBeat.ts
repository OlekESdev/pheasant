import { channel, hasSlide, maxStepsOn, melodicChannel, newMelodic, notesOf, patternsDiffer } from '../checks';
import type { Lesson } from '../types';

// Lekcja „Pierwszy bit”: perkusja → 808 → melodia → mikser → aranżacja → eksport.
// Kanały projektu ćwiczebnego: ch-kick, ch-clap, ch-hat, ch-808 (defaultProject.createPracticeProject).

export const FIRST_BEAT: Lesson = {
  id: 'first-beat',
  title: 'Pierwszy bit',
  steps: [
    {
      id: 'intro',
      title: 'Zróbmy Twój pierwszy bit',
      text: 'W około 10 minut zrobimy razem cały bit: perkusję, bas 808, melodię, miks, układ utworu i eksport do pliku. Pracujemy w osobnym projekcie ćwiczebnym — Twój bit jest bezpieczny. Każdy krok przejdzie sam, gdy go wykonasz.',
      button: 'Zaczynamy',
      workspace: 'compose',
      panel: 'sequencer',
    },
    {
      id: 'kick',
      target: '.seq__grid',
      title: 'Kick — stopa',
      text: 'Kick to najniższe, najmocniejsze uderzenie. Kliknij 1. i 9. kratkę w rzędzie Kick — będzie uderzał na „raz” i „trzy”.',
      panel: 'sequencer',
      check: ({ doc }) => maxStepsOn(doc, 'ch-kick') >= 2,
    },
    {
      id: 'clap',
      target: '.seq__grid',
      title: 'Clap — klaśnięcie',
      text: 'Postaw clap na 5. i 13. kratce — to „dwa” i „cztery”, rytm, na który kiwa się głowa.',
      check: ({ doc }) => maxStepsOn(doc, 'ch-clap') >= 2,
    },
    {
      id: 'hat',
      target: '.seq__grid',
      title: 'Hi-hat — tykanie',
      text: 'Hi-hat trzyma tempo. Włącz co najmniej 8 kratek — najszybciej: przytrzymaj przycisk myszy i przeciągnij po rzędzie.',
      check: ({ doc }) => maxStepsOn(doc, 'ch-hat') >= 8,
    },
    {
      id: 'play',
      target: '.transport__play',
      title: 'Posłuchaj',
      text: 'Naciśnij Play albo spację. Bit gra w kółko — możesz dalej klikać kratki w trakcie grania.',
      check: ({ playing }) => playing,
    },
    {
      id: 'open808',
      target: '.seq__grid',
      title: '808 — bas',
      text: '808 to bas, który gra melodię. Kliknij dwa razy nazwę „808” — otworzy się piano roll, gdzie rysuje się nuty.',
      check: ({ selectedChannelId }) => selectedChannelId === 'ch-808',
    },
    {
      id: 'notes808',
      target: '.piano',
      title: 'Narysuj linię basu',
      text: 'Kliknij w siatce, żeby postawić nutę (prawy przycisk usuwa). Postaw co najmniej 3 nuty, np. na początku 1., 2. i 3. ćwiartki. Blokada skali pilnuje, żeby wszystko pasowało.',
      panel: 'pianoRoll',
      check: ({ doc }) => notesOf(doc, 'ch-808') >= 3,
    },
    {
      id: 'glide',
      target: '.piano',
      title: 'Glide — zjazd 808',
      text: 'Kliknij narzędzie „Glide” u góry, a potem jedną z nut. 808 płynnie „zjedzie” do niej z poprzedniej — znak rozpoznawczy trapu.',
      check: ({ doc }) => hasSlide(doc, 'ch-808'),
    },
    {
      id: 'addMelody',
      target: '.browser',
      title: 'Dodaj melodię',
      text: 'W Przeglądarce kliknij kategorię „Synth” i plus (+) przy dowolnym dźwięku. Kliknięcie nazwy tylko go odsłuchuje.',
      panel: 'browser',
      check: ({ doc, base }) => newMelodic(doc, base).length > 0,
    },
    {
      id: 'chords',
      target: '.piano',
      title: 'Akordy',
      text: 'W polu „Akord” wybierz np. „moll”, a potem kliknij w siatce dwa razy w różnych miejscach — każde kliknięcie stawia cały akord.',
      panel: 'pianoRoll',
      check: ({ doc }) => {
        const ch = melodicChannel(doc);
        return !!ch && notesOf(doc, ch.id) >= 6;
      },
    },
    {
      id: 'mixHat',
      target: '.mixer',
      title: 'Mikser — głośność',
      text: 'To mikser: każdy dźwięk ma swój pasek. Przeciągnij w dół suwak na pasku „Hi-hat”, żeby był trochę cichszy.',
      panel: 'mixer',
      check: ({ doc, base }) => (channel(doc, 'ch-hat')?.volume ?? 0) < (channel(base, 'ch-hat')?.volume ?? 0) - 0.4,
    },
    {
      id: 'reverb',
      target: '.mixer',
      title: 'Pogłos',
      text: 'Na pasku melodii pokręć w górę gałkę „Reverb” — melodia zabrzmi, jakby grała w większym pomieszczeniu.',
      check: ({ doc, base }) => {
        const ch = melodicChannel(doc);
        if (!ch) return false;
        const before = channel(base, ch.id)?.mix.reverb ?? 0;
        return ch.mix.reverb > before + 0.04;
      },
    },
    {
      id: 'copy',
      target: '.patterns',
      title: 'Wariacja',
      text: 'Kliknij „Kopia”: powstanie Pattern 2. Zmień w nim kilka kratek (np. dodaj kick albo wyłącz kilka hi-hatów) — to będzie druga część utworu.',
      panel: 'sequencer',
      check: ({ doc }) => doc.patterns.length >= 2 && doc.patterns.slice(1).some((p) => patternsDiffer(doc.patterns[0]!, p)),
    },
    {
      id: 'arrange',
      target: '.playlist',
      title: 'Ułóż utwór',
      text: 'To playlista. Wybierz pattern w polu „Pędzel” i klikaj w pustych miejscach ścieżek. Postaw co najmniej 4 klipy i użyj obu patternów, np. 1, 1, 2, 1.',
      workspace: 'arrange',
      panel: 'playlist',
      check: ({ doc }) => doc.arrangement.clips.length >= 4 && new Set(doc.arrangement.clips.map((c) => c.patternId)).size >= 2,
    },
    {
      id: 'song',
      target: '.transport',
      title: 'Odtwórz cały utwór',
      text: 'Kliknij „Utwór” obok Play i naciśnij Play — teraz gra cała playlista od początku do końca.',
      check: ({ playMode, playing }) => playMode === 'song' && playing,
    },
    {
      id: 'export',
      target: '.filemenu',
      title: 'Eksport',
      text: 'Ostatni krok: Plik → „Eksport WAV…” (albo Ctrl+E). Zostaw „Cały utwór” i „Jeden plik”, kliknij „Eksportuj” i zapisz plik.',
      check: ({ exported }) => exported,
    },
    {
      id: 'done',
      title: 'Gratulacje! 🎉',
      text: 'Twój pierwszy bit jest w pliku WAV. Projekt ćwiczebny zostaje zapisany jako „Pierwszy bit (ćwiczenie)” — możesz do niego wrócić z menu Plik → Otwórz. Lekcję powtórzysz z menu Pomoc.',
      button: 'Zakończ',
    },
  ],
};

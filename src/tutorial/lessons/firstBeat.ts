import { addChannel, addClip, addNotes, duplicatePattern, setChannelMix, setChannelProps, setStep, updateNotes } from '../../project/commands';
import { newId } from '../../project/ids';
import { useProject } from '../../project/store';
import { PRESETS } from '../../library/presets';
import { useDialogs } from '../../ui/file/dialogs';
import { VOICE_PRESETS } from '../../voice/types';
import { setVoiceSettings } from '../../voice/commands';
import { channel, hasSlide, maxStepsOn, melodicChannel, newMelodic, notesOf, patternsDiffer } from '../checks';
import { doc, exportForMe, flash, run } from '../demo';
import type { Lesson } from '../types';

const note = (pitch: number, start: number, length = 12) => ({ id: newId('n'), pitch, start, length, velocity: 100 });
const steps = (ch: string, at: number[]) => run(...at.map((i) => setStep(ch, i, 100)));

// Lekcja „Pierwszy bit”: perkusja → 808 → melodia → mikser → aranżacja → wokal → eksport → przegląd reszty funkcji.
// Kanały projektu ćwiczebnego: ch-kick, ch-clap, ch-hat, ch-808 (defaultProject.createPracticeProject).

export const FIRST_BEAT: Lesson = {
  id: 'first-beat',
  title: 'Pierwszy bit',
  icon: '🥁',
  description: 'Cały bit od zera: perkusja, 808, melodia, miks, układ, wokal i eksport.',
  minutes: 15,
  steps: [
    {
      id: 'intro',
      title: 'Zróbmy Twój pierwszy bit',
      text: 'W około 15 minut zrobimy razem cały bit: perkusję, bas 808, melodię, miks, układ utworu, wokal i eksport do pliku. Na końcu pokażę, gdzie jest reszta funkcji. Pracujemy w osobnym projekcie ćwiczebnym — Twój bit jest bezpieczny. Każdy krok przejdzie sam, gdy go wykonasz.',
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
      demo: () => (flash('.seq__grid'), steps('ch-kick', [0, 8])),
    },
    {
      id: 'clap',
      target: '.seq__grid',
      title: 'Clap — klaśnięcie',
      text: 'Postaw clap na 5. i 13. kratce — to „dwa” i „cztery”, rytm, na który kiwa się głowa.',
      check: ({ doc }) => maxStepsOn(doc, 'ch-clap') >= 2,
      demo: () => (flash('.seq__grid'), steps('ch-clap', [4, 12])),
    },
    {
      id: 'hat',
      target: '.seq__grid',
      title: 'Hi-hat — tykanie',
      text: 'Hi-hat trzyma tempo. Włącz co najmniej 8 kratek — najszybciej: przytrzymaj przycisk myszy i przeciągnij po rzędzie.',
      check: ({ doc }) => maxStepsOn(doc, 'ch-hat') >= 8,
      demo: () => (flash('.seq__grid'), steps('ch-hat', [0, 2, 4, 6, 8, 10, 12, 14])),
    },
    {
      id: 'play',
      target: '.transport__play',
      title: 'Posłuchaj',
      text: 'Naciśnij Play albo spację. Bit gra w kółko — możesz dalej klikać kratki w trakcie grania.',
      check: ({ playing }) => playing,
      demo: () => (flash('.transport__play'), useProject.getState().setPlaying(true)),
    },
    {
      id: 'open808',
      target: '.seq__grid',
      title: '808 — bas',
      text: '808 to bas, który gra melodię. Kliknij dwa razy nazwę „808” — otworzy się piano roll, gdzie rysuje się nuty.',
      check: ({ selectedChannelId }) => selectedChannelId === 'ch-808',
      demo: () => {
        useProject.getState().selectChannel('ch-808');
        useProject.getState().showPanel('pianoRoll');
      },
    },
    {
      id: 'notes808',
      target: '.piano',
      title: 'Narysuj linię basu',
      text: 'Kliknij w siatce, żeby postawić nutę (prawy przycisk usuwa). Postaw co najmniej 3 nuty, np. na początku 1., 2. i 3. ćwiartki. Blokada skali pilnuje, żeby wszystko pasowało.',
      panel: 'pianoRoll',
      check: ({ doc }) => notesOf(doc, 'ch-808') >= 3,
      demo: () => (flash('.piano'), run(addNotes('ch-808', [note(24 + doc().key.root, 0, 24), note(24 + doc().key.root, 48, 24), note(27 + doc().key.root, 96, 24)]))),
    },
    {
      id: 'glide',
      target: '.piano',
      title: 'Glide — zjazd 808',
      text: 'Kliknij narzędzie „Glide” u góry, a potem jedną z nut. 808 płynnie „zjedzie” do niej z poprzedniej — znak rozpoznawczy trapu.',
      check: ({ doc }) => hasSlide(doc, 'ch-808'),
      demo: () => {
        const ns = doc().patterns.find((p) => p.id === doc().activePatternId)?.notes['ch-808'] ?? [];
        const last = ns.at(-1);
        if (last) run(updateNotes('ch-808', [{ ...last, slide: true }]));
      },
    },
    {
      id: 'addMelody',
      target: '.browser',
      title: 'Dodaj melodię',
      text: 'W Przeglądarce kliknij kategorię „Synth” i plus (+) przy dowolnym dźwięku. Kliknięcie nazwy tylko go odsłuchuje.',
      panel: 'browser',
      check: ({ doc, base }) => newMelodic(doc, base).length > 0,
      demo: () => {
        const p = PRESETS.find((x) => x.kind === 'synth' && x.name.includes('Piano')) ?? PRESETS.find((x) => x.kind === 'synth')!;
        const id = newId('ch');
        run(addChannel({ name: p.name, kind: p.kind, params: p.params, seed: p.seed, note: 60, ...(p.volume !== undefined ? { volume: p.volume } : {}) }, id));
        useProject.getState().selectChannel(id);
        flash('.browser');
      },
    },
    {
      id: 'chords',
      target: '.piano',
      title: 'Akordy',
      text: 'Narzędzie wróciło na „Rysuj”. W polu „Akord” wybierz „triada”, a potem kliknij w siatce dwa razy w różnych miejscach — każde kliknięcie stawia cały akord (3 nuty naraz).',
      panel: 'pianoRoll',
      onEnter: () => useProject.getState().setPiano({ tool: 'draw' }),
      check: ({ doc }) => {
        const ch = melodicChannel(doc);
        return !!ch && notesOf(doc, ch.id) >= 6;
      },
      demo: () => {
        const ch = melodicChannel(doc());
        if (!ch) return;
        const r = 60 + doc().key.root;
        run(addNotes(ch.id, [r, r + 3, r + 7].map((x) => note(x, 0, 48)).concat([r - 2, r + 2, r + 5].map((x) => note(x, 96, 48)))));
        flash('.piano');
      },
    },
    {
      id: 'mixHat',
      target: '.mixer',
      title: 'Mikser — głośność',
      text: 'To mikser: każdy dźwięk ma swój pasek. Przeciągnij w dół suwak na pasku „Hi-hat”, żeby był trochę cichszy.',
      workspace: 'mix',
      panel: 'mixer',
      check: ({ doc, base }) => (channel(doc, 'ch-hat')?.volume ?? 0) < (channel(base, 'ch-hat')?.volume ?? 0) - 0.4,
      demo: () => (flash('.mixer'), run(setChannelProps('ch-hat', { volume: (channel(doc(), 'ch-hat')?.volume ?? 0) - 4 }))),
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
      demo: () => {
        const ch = melodicChannel(doc());
        if (ch) run(setChannelMix(ch.id, { reverb: Math.min(1, ch.mix.reverb + 0.3) }));
        flash('.mixer');
      },
    },
    {
      id: 'copy',
      target: '.seq',
      title: 'Wariacja',
      text: 'Kliknij „Kopia” u góry: powstanie kopia patternu. Zmień w niej kilka kratek (np. dodaj kick albo wyłącz kilka hi-hatów) — to będzie druga część utworu.',
      workspace: 'compose',
      panel: 'sequencer',
      check: ({ doc }) => doc.patterns.length >= 2 && doc.patterns.slice(1).some((p) => patternsDiffer(doc.patterns[0]!, p)),
      demo: () => {
        const id = newId('pat');
        run(duplicatePattern(doc().patterns[0]!.id, id));
        useProject.getState().setActivePattern(id);
        run(setStep('ch-kick', 3, 100), setStep('ch-kick', 11, 100));
        flash('.seq');
      },
    },
    {
      id: 'arrange',
      target: '.playlist',
      title: 'Ułóż utwór',
      text: 'To playlista. Wybierz pattern w polu „Pędzel” i klikaj w pustych miejscach ścieżek. Postaw co najmniej 4 klipy i użyj obu patternów, np. 1, 1, 2, 1.',
      workspace: 'arrange',
      panel: 'playlist',
      check: ({ doc }) => doc.arrangement.clips.length >= 4 && new Set(doc.arrangement.clips.map((c) => c.patternId)).size >= 2,
      demo: () => {
        const ps = doc().patterns;
        const order = [ps[0]!, ps[0]!, ps[1] ?? ps[0]!, ps[0]!];
        run(...order.map((p, i) => addClip({ id: newId('clip'), patternId: p.id, track: 0, start: order.slice(0, i).reduce((a, q) => a + q.length, 0), length: p.length })));
        flash('.playlist');
      },
    },
    {
      id: 'song',
      target: '.transport',
      title: 'Odtwórz cały utwór',
      text: 'Obok Play jest przełącznik „Pattern / Utwór”. Gdy stawiasz klipy, program sam przełącza się na „Utwór”. Naciśnij Play — teraz gra cała playlista od początku do końca.',
      onEnter: () => useProject.getState().setPlaying(false),
      check: ({ playMode, playing }) => playMode === 'song' && playing,
      demo: () => {
        useProject.getState().setPlayMode('song');
        useProject.getState().setPlaying(true);
        flash('.transport');
      },
    },
    {
      id: 'vocal',
      target: '.voice',
      title: 'Voice Studio — wokal',
      text: 'Tu nagrywasz głos do bitu. W karcie „Rack efektów” wybierz preset, np. „Trap Tune” — od razu ustawi strojenie (Auto-Tune), EQ, kompresor, de-esser, pogłos i echo.',
      workspace: 'vocal',
      panel: 'voice',
      check: ({ doc, base }) => !!doc.voice && JSON.stringify(doc.voice.settings) !== JSON.stringify(base.voice?.settings ?? null),
      demo: () => (flash('.voice'), run(setVoiceSettings((s) => VOICE_PRESETS.trap(s), 'Preset wokalu'))),
    },
    {
      id: 'record',
      target: '.voice__bar--transport',
      title: 'Nagraj kilka słów',
      text: 'Załóż słuchawki, u góry kliknij „Włącz mikrofon”, a potem czerwony przycisk ● — nagrywasz razem z bitem. Kwadrat ■ kończy nagrywanie. Nagranie możesz potem ciąć (S), przycinać i wyciszać na fali, a A/B porównuje głos przed i po obróbce. Nie masz mikrofonu? Kliknij „Dalej bez nagrywania”.',
      button: 'Dalej bez nagrywania',
      check: ({ doc, base }) => (doc.voice?.clips.length ?? 0) > (base.voice?.clips.length ?? 0),
    },
    {
      id: 'export',
      target: '.filemenu',
      title: 'Eksport',
      text: 'Teraz zapisz bit do pliku: Plik → „Eksport WAV…” (albo Ctrl+E). Zostaw „Cały utwór” i „Jeden plik”, kliknij „Eksportuj” i zapisz plik. (Sam wokal albo wokal z bitem zapiszesz też w Voice Studio, w karcie „Wyjście”.)',
      onEnter: () => useProject.getState().setPlaying(false),
      check: ({ exported }) => exported,
      demo: () => exportForMe(),
    },
    {
      id: 'tourFile',
      target: '.filemenu',
      title: 'Co jeszcze jest w menu Plik',
      text: '„Nowy…” — zaczniesz od gotowego szablonu (trap, drill, boom bap, lo-fi…). „Importuj bit” otwiera plik MIDI albo projekt FL Studio. „Kosz projektu” przywraca usunięte dźwięki i patterny. Projekt zapisuje się sam, a Ctrl+S zapisuje od razu.',
      button: 'Dalej',
      onEnter: () => useDialogs.getState().show(null),
    },
    {
      id: 'tourLibrary',
      target: '.browser__imports',
      title: 'Własne dźwięki',
      text: '„Importuj audio…” dodaje Twoje sample — dłuższe nagranie program potnie na takty i wykryje tempo, a w edytorze dźwięku potniesz je na kawałki (slicer). „Import CC0…” dodaje darmowe dźwięki z internetu, które wolno używać bez pytania o zgodę.',
      button: 'Dalej',
      panel: 'browser',
    },
    {
      id: 'tourAutomation',
      target: '.playlist__toolbar',
      title: 'Automatyzacja i ścieżki',
      text: '„+ Automatyzacja” dodaje pod playlistą linię, na której rysujesz zmiany w czasie, np. narastający filtr przed refrenem albo wyciszenie na końcu. „+ Ścieżka” dokłada miejsce na kolejne klipy.',
      button: 'Dalej',
      workspace: 'arrange',
      panel: 'playlist',
    },
    {
      id: 'tourTop',
      target: '.topbar__actions',
      title: 'Pomoc zawsze pod ręką',
      text: 'Lupa (Ctrl+K) wyszukuje każde polecenie — wpisz np. „eksport” albo „glass”. „Pomoc” ma słowniczek pojęć (F1) i listę skrótów, a w „Ustawieniach” zmienisz wygląd (Graphite, Flat, Glass) i skróty. Klawisze Z S X D C… grają wybranym dźwiękiem jak pianino.',
      button: 'Dalej',
    },
    {
      id: 'done',
      title: 'Gratulacje! 🎉',
      onEnter: () => useDialogs.getState().show(null),
      text: 'Twój pierwszy bit jest w pliku WAV. Projekt ćwiczebny zostaje zapisany jako „Pierwszy bit (ćwiczenie)” — możesz do niego wrócić z menu Plik → Otwórz. Kolejne lekcje (melodie, wokal i efekty, wygląd…) czekają w menu Pomoc → Centrum nauki.',
      button: 'Zakończ',
    },
  ],
};

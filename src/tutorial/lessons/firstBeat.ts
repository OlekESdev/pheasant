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
import { t } from '../../locale/lang';

const note = (pitch: number, start: number, length = 12) => ({ id: newId('n'), pitch, start, length, velocity: 100 });
const steps = (ch: string, at: number[]) => run(...at.map((i) => setStep(ch, i, 100)));

// Lekcja „Pierwszy bit”: perkusja → 808 → melodia → mikser → aranżacja → wokal → eksport → przegląd reszty funkcji.
// Kanały projektu ćwiczebnego: ch-kick, ch-clap, ch-hat, ch-808 (defaultProject.createPracticeProject).

export const FIRST_BEAT: Lesson = {
  id: 'first-beat',
  title: t('Pierwszy bit', 'First beat'),
  icon: '🥁',
  description: t('Cały bit od zera: perkusja, 808, melodia, miks, układ, wokal i eksport.', 'A whole beat from scratch: drums, 808, melody, mix, arrangement, vocals and export.'),
  minutes: 15,
  steps: [
    {
      id: 'intro',
      title: t('Zróbmy Twój pierwszy bit', 'Let’s make your first beat'),
      text: t('W około 15 minut zrobimy razem cały bit: perkusję, bas 808, melodię, miks, układ utworu, wokal i eksport do pliku. Na końcu pokażę, gdzie jest reszta funkcji. Pracujemy w osobnym projekcie ćwiczebnym — Twój bit jest bezpieczny. Każdy krok przejdzie sam, gdy go wykonasz.', 'In about 15 minutes we’ll make a whole beat together: drums, 808 bass, melody, mix, song arrangement, vocals and export to a file. At the end I’ll show you where the rest of the features are. We work in a separate practice project — your beat is safe. Each step moves on by itself once you’ve done it.'),
      button: t('Zaczynamy', 'Let’s go'),
      workspace: 'compose',
      panel: 'sequencer',
    },
    {
      id: 'kick',
      target: '.seq__grid',
      title: t('Kick — stopa', 'Kick — the bass drum'),
      text: t('Kick to najniższe, najmocniejsze uderzenie. Kliknij 1. i 9. kratkę w rzędzie Kick — będzie uderzał na „raz” i „trzy”.', 'The kick is the lowest, strongest hit. Click steps 1 and 9 in the Kick row — it will hit on “one” and “three”.'),
      panel: 'sequencer',
      check: ({ doc }) => maxStepsOn(doc, 'ch-kick') >= 2,
      demo: () => (flash('.seq__grid'), steps('ch-kick', [0, 8])),
    },
    {
      id: 'clap',
      target: '.seq__grid',
      title: t('Clap — klaśnięcie', 'Clap'),
      text: t('Postaw clap na 5. i 13. kratce — to „dwa” i „cztery”, rytm, na który kiwa się głowa.', 'Put a clap on steps 5 and 13 — that’s “two” and “four”, the beat your head nods to.'),
      check: ({ doc }) => maxStepsOn(doc, 'ch-clap') >= 2,
      demo: () => (flash('.seq__grid'), steps('ch-clap', [4, 12])),
    },
    {
      id: 'hat',
      target: '.seq__grid',
      title: t('Hi-hat — tykanie', 'Hi-hat — the ticking'),
      text: t('Hi-hat trzyma tempo. Włącz co najmniej 8 kratek — najszybciej: przytrzymaj przycisk myszy i przeciągnij po rzędzie.', 'The hi-hat keeps time. Turn on at least 8 steps — fastest way: hold the mouse button and drag along the row.'),
      check: ({ doc }) => maxStepsOn(doc, 'ch-hat') >= 8,
      demo: () => (flash('.seq__grid'), steps('ch-hat', [0, 2, 4, 6, 8, 10, 12, 14])),
    },
    {
      id: 'play',
      target: '.transport__play',
      title: t('Posłuchaj', 'Listen'),
      text: t('Naciśnij Play albo spację. Bit gra w kółko — możesz dalej klikać kratki w trakcie grania.', 'Press Play or space. The beat loops — you can keep clicking steps while it plays.'),
      check: ({ playing }) => playing,
      demo: () => (flash('.transport__play'), useProject.getState().setPlaying(true)),
    },
    {
      id: 'open808',
      target: '.seq__grid',
      title: t('808 — bas', '808 — the bass'),
      text: t('808 to bas, który gra melodię. Kliknij dwa razy nazwę „808” — otworzy się piano roll, gdzie rysuje się nuty.', 'The 808 is a bass that plays a melody. Double-click the name “808” — the piano roll opens, where you draw notes.'),
      check: ({ selectedChannelId }) => selectedChannelId === 'ch-808',
      demo: () => {
        useProject.getState().selectChannel('ch-808');
        useProject.getState().showPanel('pianoRoll');
      },
    },
    {
      id: 'notes808',
      target: '.piano',
      title: t('Narysuj linię basu', 'Draw a bass line'),
      text: t('Kliknij w siatce, żeby postawić nutę (prawy przycisk usuwa). Postaw co najmniej 3 nuty, np. na początku 1., 2. i 3. ćwiartki. Blokada skali pilnuje, żeby wszystko pasowało.', 'Click in the grid to place a note (right-click deletes). Place at least 3 notes, e.g. at the start of the 1st, 2nd and 3rd beat. Scale lock makes sure everything fits.'),
      panel: 'pianoRoll',
      check: ({ doc }) => notesOf(doc, 'ch-808') >= 3,
      demo: () => (flash('.piano'), run(addNotes('ch-808', [note(24 + doc().key.root, 0, 24), note(24 + doc().key.root, 48, 24), note(27 + doc().key.root, 96, 24)]))),
    },
    {
      id: 'glide',
      target: '.piano',
      title: t('Glide — zjazd 808', 'Glide — the 808 slide'),
      text: t('Kliknij narzędzie „Glide” u góry, a potem jedną z nut. 808 płynnie „zjedzie” do niej z poprzedniej — znak rozpoznawczy trapu.', 'Click the “Glide” tool at the top, then one of the notes. The 808 “slides” smoothly into it from the previous one — a trap trademark.'),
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
      title: t('Dodaj melodię', 'Add a melody'),
      text: t('W Przeglądarce kliknij kategorię „Synth” i plus (+) przy dowolnym dźwięku. Kliknięcie nazwy tylko go odsłuchuje.', 'In the Browser click the “Synth” category and the plus (+) next to any sound. Clicking the name only previews it.'),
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
      title: t('Akordy', 'Chords'),
      text: t('Narzędzie wróciło na „Rysuj”. W polu „Akord” wybierz „triada”, a potem kliknij w siatce dwa razy w różnych miejscach — każde kliknięcie stawia cały akord (3 nuty naraz).', 'The tool is back on “Draw”. In the “Chord” field choose “triad”, then click twice in the grid in different places — each click places a whole chord (3 notes at once).'),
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
      title: t('Mikser — głośność', 'Mixer — volume'),
      text: t('To mikser: każdy dźwięk ma swój pasek. Przeciągnij w dół suwak na pasku „Hi-hat”, żeby był trochę cichszy.', 'This is the mixer: every sound has its own strip. Drag the fader on the “Hi-hat” strip down to make it a little quieter.'),
      workspace: 'mix',
      panel: 'mixer',
      check: ({ doc, base }) => (channel(doc, 'ch-hat')?.volume ?? 0) < (channel(base, 'ch-hat')?.volume ?? 0) - 0.4,
      demo: () => (flash('.mixer'), run(setChannelProps('ch-hat', { volume: (channel(doc(), 'ch-hat')?.volume ?? 0) - 4 }))),
    },
    {
      id: 'reverb',
      target: '.mixer',
      title: t('Pogłos', 'Reverb'),
      text: t('Na pasku melodii pokręć w górę gałkę „Reverb” — melodia zabrzmi, jakby grała w większym pomieszczeniu.', 'On the melody strip turn the “Reverb” knob up — the melody will sound as if it plays in a bigger room.'),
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
      title: t('Wariacja', 'Variation'),
      text: t('Kliknij „Kopia” u góry: powstanie kopia patternu. Zmień w niej kilka kratek (np. dodaj kick albo wyłącz kilka hi-hatów) — to będzie druga część utworu.', 'Click “Copy” at the top: a copy of the pattern is made. Change a few steps in it (e.g. add a kick or turn off a few hi-hats) — this will be the second part of the song.'),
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
      title: t('Ułóż utwór', 'Arrange the song'),
      text: t('To playlista. Wybierz pattern w polu „Pędzel” i klikaj w pustych miejscach ścieżek. Postaw co najmniej 4 klipy i użyj obu patternów, np. 1, 1, 2, 1.', 'This is the playlist. Pick a pattern in the “Brush” field and click empty spots on the tracks. Place at least 4 clips and use both patterns, e.g. 1, 1, 2, 1.'),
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
      title: t('Odtwórz cały utwór', 'Play the whole song'),
      text: t('Obok Play jest przełącznik „Pattern / Utwór”. Gdy stawiasz klipy, program sam przełącza się na „Utwór”. Naciśnij Play — teraz gra cała playlista od początku do końca.', 'Next to Play there’s a “Pattern / Song” switch. When you place clips, the app switches to “Song” by itself. Press Play — now the whole playlist plays from start to end.'),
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
      title: t('Voice Studio — wokal', 'Voice Studio — vocals'),
      text: t('Tu nagrywasz głos do bitu. W karcie „Rack efektów” wybierz preset, np. „Trap Tune” — od razu ustawi automatyczne strojenie głosu, EQ, kompresor, de-esser, pogłos i echo.', 'Here you record vocals for the beat. In the “Effects rack” card pick a preset, e.g. “Trap Tune” — it sets automatic pitch correction, EQ, compressor, de-esser, reverb and echo right away.'),
      workspace: 'vocal',
      panel: 'voice',
      check: ({ doc, base }) => !!doc.voice && JSON.stringify(doc.voice.settings) !== JSON.stringify(base.voice?.settings ?? null),
      demo: () => (flash('.voice'), run(setVoiceSettings((s) => VOICE_PRESETS.trap(s), 'Preset wokalu'))),
    },
    {
      id: 'record',
      target: '.voice__bar--transport',
      title: t('Nagraj kilka słów', 'Record a few words'),
      text: t('Załóż słuchawki, u góry kliknij „Włącz mikrofon”, a potem czerwony przycisk ● — nagrywasz razem z bitem. Kwadrat ■ kończy nagrywanie. Nagranie możesz potem ciąć (S), przycinać i wyciszać na fali, a A/B porównuje głos przed i po obróbce. Nie masz mikrofonu? Kliknij „Dalej bez nagrywania”.', 'Put on headphones, click “Turn on microphone” at the top, then the red ● button — you record along with the beat. The square ■ stops recording. Afterwards you can cut (S), trim and fade the recording on the waveform, and A/B compares the voice before and after processing. No microphone? Click “Continue without recording”.'),
      button: t('Dalej bez nagrywania', 'Continue without recording'),
      check: ({ doc, base }) => (doc.voice?.clips.length ?? 0) > (base.voice?.clips.length ?? 0),
    },
    {
      id: 'export',
      target: '.filemenu',
      title: t('Eksport', 'Export'),
      text: t('Teraz zapisz bit do pliku: Plik → „Eksport WAV…” (albo Ctrl+E). Zostaw „Cały utwór” i „Jeden plik”, kliknij „Eksportuj” i zapisz plik. (Sam wokal albo wokal z bitem zapiszesz też w Voice Studio, w karcie „Wyjście”.)', 'Now save the beat to a file: File → “Export WAV…” (or Ctrl+E). Leave “Whole song” and “One file”, click “Export” and save the file. (Vocals alone or vocals with the beat can also be saved in Voice Studio, in the “Output” card.)'),
      onEnter: () => useProject.getState().setPlaying(false),
      check: ({ exported }) => exported,
      demo: () => exportForMe(),
    },
    {
      id: 'tourFile',
      target: '.filemenu',
      title: t('Co jeszcze jest w menu Plik', 'What else is in the File menu'),
      text: t('„Nowy…” — zaczniesz od gotowego szablonu (trap, drill, boom bap, lo-fi…). „Importuj bit” otwiera plik MIDI albo projekt FL Studio. „Kosz projektu” przywraca usunięte dźwięki i patterny. Projekt zapisuje się sam, a Ctrl+S zapisuje od razu.', '“New…” — start from a ready-made template (trap, drill, boom bap, lo-fi…). “Import beat” opens a MIDI file or an FL Studio project. “Project trash” restores deleted sounds and patterns. The project saves itself, and Ctrl+S saves right away.'),
      button: t('Dalej', 'Next'),
      onEnter: () => useDialogs.getState().show(null),
    },
    {
      id: 'tourLibrary',
      target: '.browser__imports',
      title: t('Własne dźwięki', 'Your own sounds'),
      text: t('„Importuj audio…” dodaje Twoje sample — dłuższe nagranie program potnie na takty i wykryje tempo, a w edytorze dźwięku potniesz je na kawałki (slicer). „Import CC0…” dodaje darmowe dźwięki z internetu, które wolno używać bez pytania o zgodę.', '“Import audio…” adds your own samples — the app cuts longer recordings into bars and detects the tempo, and in the sound editor you can slice them into pieces (slicer). “Import CC0…” adds free sounds from the internet that you may use without asking permission.'),
      button: t('Dalej', 'Next'),
      panel: 'browser',
    },
    {
      id: 'tourAutomation',
      target: '.playlist__toolbar',
      title: t('Automatyzacja i ścieżki', 'Automation and tracks'),
      text: t('„+ Automatyzacja” dodaje pod playlistą linię, na której rysujesz zmiany w czasie, np. narastający filtr przed refrenem albo wyciszenie na końcu. „+ Ścieżka” dokłada miejsce na kolejne klipy.', '“+ Automation” adds a lane under the playlist where you draw changes over time, e.g. a rising filter before the chorus or a fade-out at the end. “+ Track” adds room for more clips.'),
      button: t('Dalej', 'Next'),
      workspace: 'arrange',
      panel: 'playlist',
    },
    {
      id: 'tourTop',
      target: '.topbar__actions',
      title: t('Pomoc zawsze pod ręką', 'Help is always at hand'),
      text: t('Lupa (Ctrl+K) wyszukuje każde polecenie — wpisz np. „eksport” albo „glass”. „Pomoc” ma słowniczek pojęć (F1) i listę skrótów, a w „Ustawieniach” zmienisz wygląd (Graphite, Flat, Glass) i skróty. Klawisze Z S X D C… grają wybranym dźwiękiem jak pianino.', 'The magnifier (Ctrl+K) finds any command — type e.g. “export” or “glass”. “Help” has a glossary (F1) and a list of shortcuts, and in “Settings” you can change the look (Graphite, Flat, Glass), the language and shortcuts. The keys Z S X D C… play the chosen sound like a piano.'),
      button: t('Dalej', 'Next'),
    },
    {
      id: 'done',
      title: t('Gratulacje! 🎉', 'Congratulations! 🎉'),
      onEnter: () => useDialogs.getState().show(null),
      text: t('Twój pierwszy bit jest w pliku WAV. Projekt ćwiczebny zostaje zapisany jako „Pierwszy bit (ćwiczenie)” — możesz do niego wrócić z menu Plik → Otwórz. Kolejne lekcje (melodie, wokal i efekty, wygląd…) czekają w menu Pomoc → Centrum nauki.', 'Your first beat is in a WAV file. The practice project is saved as “Pierwszy bit (ćwiczenie)” — you can come back to it from File → My beats. More lessons (melodies, vocals and effects, looks…) are waiting in Help → Learning Center.'),
      button: t('Zakończ', 'Finish'),
    },
  ],
};

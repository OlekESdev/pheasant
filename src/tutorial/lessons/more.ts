import { addChannel, addClip, addLane, addNotes, setBpm, setChannelMix, setChannelParam, setChannelProps, setKey, setLanePoints, setStep } from '../../project/commands';
import { createPracticeProject } from '../../project/defaultProject';
import { newId } from '../../project/ids';
import { useProject } from '../../project/store';
import type { ProjectDoc } from '../../project/types';
import { PRESETS } from '../../library/presets';
import { projectFromTemplate, TEMPLATES } from '../../library/templates';
import { getToken } from '../../theme/adjust';
import { PALETTES } from '../../theme/palettes';
import { applyPaletteToTheme, factoryFor, randomTheme, setAdjust, useTheme } from '../../theme/themeStore';
import { cleanAdjust } from '../../theme/adjust';
import type { ThemeFile } from '../../theme/types';
import { useDialogs } from '../../ui/file/dialogs';
import { setVoiceSettings } from '../../voice/commands';
import { TUNE_PRESETS, VOICE_PRESETS } from '../../voice/types';
import { channel, melodicChannel, newMelodic, notesOf, stepsOn } from '../checks';
import { doc, exportForMe, flash, run } from '../demo';
import type { Lesson, TutorialCtx } from '../types';
import { t } from '../../locale/lang';

// Dodatkowe lekcje Centrum nauki. Każdy krok: co pokazać, polecenie, warunek „zrobione” i pokaz „Zrób to za mnie”.

const note = (pitch: number, start: number, length = 12) => ({ id: newId('n'), pitch, start, length, velocity: 100 });
const p = () => useProject.getState();
const dialogs = () => useDialogs.getState();
/** Okno „Gotowe pomysły” (ładowane dopiero przy użyciu — moduł ciągnie silnik dźwięku). */
const openIdeas = (tab: 'melody' | 'song') => import('../../ui/ideas/ideasState').then((m) => m.openIdeas(tab));

function fromTemplate(id: string, arranged = true): () => ProjectDoc {
  return () => {
    const t = TEMPLATES.find((x) => x.id === id) ?? TEMPLATES[0]!;
    const d = projectFromTemplate(t);
    return arranged ? d : { ...d, arrangement: { ...d.arrangement, clips: [], lanes: [] } };
  };
}

function addSynth(): string {
  const pr = PRESETS.find((x) => x.kind === 'synth' && x.name.includes('Piano')) ?? PRESETS.find((x) => x.kind === 'synth')!;
  const id = newId('ch');
  run(addChannel({ name: pr.name, kind: pr.kind, params: pr.params, seed: pr.seed, note: 60, ...(pr.volume !== undefined ? { volume: pr.volume } : {}) }, id));
  p().selectChannel(id);
  return id;
}

const themeAdjust = (t: ThemeFile) => cleanAdjust(t.adjust, factoryFor(t));
const curAdjust = () => themeAdjust(useTheme.getState().current);
const accent = (t: ThemeFile) => getToken(t, 'primitive', 'color.accent.500');
const totalNotes = (d: ProjectDoc) => d.patterns.reduce((a, pt) => a + Object.values(pt.notes).reduce((b, n) => b + n.length, 0), 0);
const voiceSettings = (c: TutorialCtx, which: 'doc' | 'base') => JSON.stringify((which === 'doc' ? c.doc : c.base).voice?.settings ?? null);

// ---------------------------------------------------------------- Wycieczka po programie

export const TOUR: Lesson = {
  id: 'tour',
  title: t('Wycieczka po programie', 'Tour of the app'),
  icon: '🧭',
  description: t('Gdzie co jest: przestrzenie robocze, odtwarzanie, tempo, wyszukiwarka poleceń, pomoc i ustawienia.', 'Where everything is: workspaces, playback, tempo, command search, help and settings.'),
  minutes: 5,
  practice: fromTemplate('trap-140'),
  practiceName: 'Lekcja — wycieczka (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: t('Krótka wycieczka', 'A short tour'),
      text: t('Pokażę Ci, gdzie co jest. Na ćwiczenie dostajesz gotowy bit, więc możesz śmiało klikać wszystko — nic nie zepsujesz. W każdej chwili możesz zwinąć to okienko (przycisk „–”) i swobodnie poklikać.', 'I’ll show you where everything is. You get a ready-made beat to practise on, so click anything you like — you won’t break anything. You can collapse this box at any time (the “–” button) and click around freely.'),
      button: t('Zaczynamy', 'Let’s go'),
      workspace: 'compose',
    },
    {
      id: 'workspaces',
      target: '[data-tour="workspaces"]',
      title: t('Przestrzenie robocze', 'Workspaces'),
      text: t('U góry są cztery przestrzenie: Komponowanie, Aranżacja, Miks i Wokal. Każda pokazuje inny zestaw paneli. Kliknij „Miks”.', 'At the top there are four workspaces: Compose, Arrange, Mix and Vocal. Each shows a different set of windows. Click “Mix”.'),
      check: ({ workspace }) => workspace === 'mix',
      demo: () => (flash('[data-tour="workspaces"]'), p().setWorkspace('mix')),
    },
    {
      id: 'back',
      target: '[data-tour="workspaces"]',
      title: t('I z powrotem', 'And back'),
      text: t('Widzisz? Teraz na środku jest mikser. Wróć do „Komponowanie” — tam powstaje rytm i melodia.', 'See? Now the mixer is in the middle. Go back to “Compose” — that’s where rhythm and melody are made.'),
      check: ({ workspace }) => workspace === 'compose',
      demo: () => p().setWorkspace('compose'),
    },
    {
      id: 'play',
      target: '.transport__play',
      title: t('Odtwarzanie', 'Playback'),
      text: t('Naciśnij Play (albo spację), żeby posłuchać gotowego bitu.', 'Press Play (or space) to hear the ready-made beat.'),
      check: ({ playing }) => playing,
      demo: () => (flash('.transport__play'), p().setPlaying(true)),
    },
    {
      id: 'bpm',
      target: '.bpm',
      title: t('Tempo (BPM)', 'Tempo (BPM)'),
      text: t('BPM to tempo — ile uderzeń na minutę. Złap liczbę myszą i przeciągnij w górę albo w dół (albo kliknij i wpisz). Słychać od razu.', 'BPM is the tempo — how many beats per minute. Grab the number with the mouse and drag up or down (or click and type). You hear it right away.'),
      check: ({ doc, base }) => doc.bpm !== base.bpm,
      demo: () => (flash('.bpm'), run(setBpm(doc().bpm + 10))),
    },
    {
      id: 'panels',
      target: '.dock-area',
      title: t('Panele', 'Windows'),
      text: t('Każdy panel możesz złapać za zakładkę i przeciągnąć w inne miejsce, a dwuklik na zakładce powiększa go na cały ekran. Przycisk „Układ” u góry przywraca porządek. Spróbuj — a potem kliknij „Dalej”.', 'You can grab any window by its tab and drag it somewhere else; drag the thin line between windows to resize them. “⧉” in a window’s corner takes it out as a floating window, “⤢” maximizes it. “Reset layout” at the top restores order. Try it — then click “Next”.'),
      button: t('Dalej', 'Next'),
      free: true,
    },
    {
      id: 'palette',
      target: '[data-tour="palette"]',
      title: t('Wyszukiwarka poleceń', 'Command search'),
      text: t('Lupa (albo Ctrl+K) otwiera wyszukiwarkę wszystkich poleceń programu. Otwórz ją.', 'The magnifier (or Ctrl+K) opens a search for every command in the app. Open it.'),
      check: ({ dialog }) => dialog === 'palette',
      demo: () => (flash('[data-tour="palette"]'), dialogs().show('palette')),
    },
    {
      id: 'paletteUse',
      target: '.palette',
      title: t('Wpisz, czego szukasz', 'Type what you’re looking for'),
      text: t('Wpisz np. „mikser”, „eksport” albo „glass” i naciśnij Enter. Esc zamyka okno. Kiedy skończysz, zamknij wyszukiwarkę.', 'Type e.g. “mixer”, “export” or “glass” and press Enter. Esc closes the box. When you’re done, close the search.'),
      check: ({ dialog }) => dialog === null,
      demo: () => dialogs().show(null),
    },
    {
      id: 'ideas',
      target: '.topbar__actions',
      title: t('Gotowe pomysły (F2)', 'Ready-made ideas (F2)'),
      text: t('Brak pomysłu? F2 otwiera Gotowe pomysły: melodie, akordy, basy, rytmy i cały układ utworu jednym kliknięciem. Naciśnij F2 (albo Pomoc → Gotowe pomysły).', 'Out of ideas? F2 opens Ready-made ideas: melodies, chords, basses, rhythms and a whole song arrangement in one click. Press F2 (or Help → Ready-made ideas).'),
      check: ({ dialog }) => dialog === 'ideas',
      demo: () => openIdeas('melody'),
    },
    {
      id: 'howto',
      target: '.topbar__actions',
      title: t('Jak to zrobić? (F3)', 'How do I…? (F3)'),
      text: t('F3 to spis odpowiedzi na pytania typu „jak dodać wokal?” — z przyciskiem, który od razu zabiera we właściwe miejsce. Naciśnij F3.', 'F3 is a list of answers to questions like “how do I add vocals?” — with a button that takes you straight to the right place. Press F3.'),
      onEnter: () => dialogs().show(null),
      check: ({ dialog }) => dialog === 'howto',
      demo: () => dialogs().show('howto'),
    },
    {
      id: 'settings',
      target: '[data-tour="settings"]',
      title: t('Ustawienia', 'Settings'),
      text: t('W „Ustawieniach” zmienisz wygląd programu (kolory, animacje, czcionkę, tło) i skróty klawiszowe. Otwórz je — wszystkiego nauczysz się w lekcji „Wygląd i skróty”.', 'In “Settings” you can change the app’s language, look (colours, animations, font, background) and keyboard shortcuts. Open them — you’ll learn it all in the “Looks and shortcuts” lesson.'),
      onEnter: () => dialogs().show(null),
      check: ({ drawer }) => drawer,
      demo: () => (flash('[data-tour="settings"]'), dialogs().toggleDrawer(true, 'theme')),
    },
    {
      id: 'status',
      target: '.statusbar',
      title: t('Pasek stanu', 'Status bar'),
      text: t('Na samym dole widać, czy projekt jest zapisany, jak działa dźwięk i czy coś jest za głośno. Projekt zapisuje się sam co chwilę.', 'At the very bottom you can see whether the project is saved, how the audio is doing and whether something is too loud. The project saves itself every little while.'),
      button: t('Dalej', 'Next'),
      onEnter: () => dialogs().toggleDrawer(false),
    },
    {
      id: 'done',
      title: t('Znasz już program! 🧭', 'You know the app now! 🧭'),
      text: t('Teraz wybierz kolejną lekcję w Centrum nauki (menu Pomoc). Polecam „Pierwszy bit”, jeśli jeszcze go nie zrobiłeś.', 'Now pick another lesson in the Learning Center (Help menu). I recommend “First beat” if you haven’t done it yet.'),
      button: t('Zakończ', 'Finish'),
    },
  ],
};

// ---------------------------------------------------------------- Dźwięki i mikser

export const SOUND: Lesson = {
  id: 'sound',
  title: t('Dźwięki i mikser', 'Sounds and mixer'),
  icon: '🎛️',
  description: t('Wybieranie i dodawanie dźwięków, edytor dźwięku, wyciszanie, panorama, EQ, kompresja i efekty.', 'Choosing and adding sounds, the sound editor, muting, pan, EQ, compression and effects.'),
  minutes: 8,
  practice: () => {
    const d = createPracticeProject();
    const pt = d.patterns[0]!;
    const fill = (id: string, at: number[]) => {
      pt.steps[id] = pt.steps[id]!.map((_, i) => (at.includes(i) ? 100 : 0));
    };
    fill('ch-kick', [0, 8]);
    fill('ch-clap', [4, 12]);
    fill('ch-hat', [0, 2, 4, 6, 8, 10, 12, 14]);
    return d;
  },
  practiceName: 'Lekcja — dźwięki (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: t('Dźwięki i mikser', 'Sounds and mixer'),
      text: t('Masz gotowy prosty rytm. Nauczysz się dobierać dźwięki, zmieniać ich brzmienie i miksować — czyli ustawiać, co ma być głośno, co cicho, co z lewej, a co z prawej.', 'You have a simple rhythm ready. You’ll learn to choose sounds, change how they sound and mix — that is, decide what’s loud, what’s quiet, what’s on the left and what’s on the right.'),
      button: t('Zaczynamy', 'Let’s go'),
      workspace: 'compose',
      panel: 'browser',
    },
    {
      id: 'listen',
      target: '.browser',
      title: t('Przeglądarka dźwięków', 'Sound browser'),
      text: t('Kliknij nazwę dźwięku, żeby go posłuchać. Kategorie (Kick, Snare, Hi-hat…) i wyszukiwarka zawężają listę — wpisz np. „drill” albo „lo-fi”. Posłuchaj kilku, a potem kliknij „Dalej”.', 'Click a sound’s name to hear it. Categories (Kick, Snare, Hi-hat…) and the search box narrow the list — type e.g. “drill” or “lo-fi”. Listen to a few, then click “Next”.'),
      button: t('Dalej', 'Next'),
      free: true,
      panel: 'browser',
    },
    {
      id: 'add',
      target: '.browser',
      title: t('Dodaj dźwięk', 'Add a sound'),
      text: t('Kliknij plus (+) przy dźwięku, który Ci się podoba — np. coś z kategorii „Perc” (przeszkadzajki). Pojawi się jako nowy rząd w sekwencerze.', 'Click the plus (+) next to a sound you like — e.g. something from the “Perc” (percussion) category. It appears as a new row in the sequencer.'),
      check: ({ doc, base }) => doc.channels.length > base.channels.length,
      demo: () => {
        const pr = PRESETS.find((x) => x.category === 'perc') ?? PRESETS[0]!;
        const id = newId('ch');
        run(addChannel({ name: pr.name, kind: pr.kind, params: pr.params, seed: pr.seed, note: 60 }, id));
        p().selectChannel(id);
        flash('.browser');
      },
    },
    {
      id: 'place',
      target: '.seq__grid',
      title: t('Postaw go w rytmie', 'Put it in the rhythm'),
      text: t('W nowym rzędzie (na dole sekwencera) włącz co najmniej 3 kratki, gdzie chcesz. Naciśnij spację, żeby posłuchać.', 'In the new row (at the bottom of the sequencer) turn on at least 3 steps wherever you like. Press space to listen.'),
      panel: 'sequencer',
      check: ({ doc, base }) => {
        const added = doc.channels.filter((c) => !base.channels.some((b) => b.id === c.id));
        const last = added.at(-1) ?? doc.channels.at(-1);
        return !!last && stepsOn(doc, last.id) >= 3;
      },
      demo: () => {
        const last = doc().channels.at(-1)!;
        run(...[3, 7, 11, 14].map((i) => setStep(last.id, i, 100)));
        flash('.seq__grid');
      },
    },
    {
      id: 'edit',
      target: '.editor',
      title: t('Edytor dźwięku', 'Sound editor'),
      text: t('Kliknij nazwę dowolnego rzędu — pod sekwencerem pojawi się jego edytor. Pokręć dowolną gałką (przeciągnij w górę/dół), żeby zmienić brzmienie. Dwuklik na gałce przywraca wartość domyślną.', 'Click the name of any row — its editor appears under the sequencer. Turn any knob (drag up/down) to change the sound. Double-clicking a knob restores the default value.'),
      check: ({ doc, base }) => doc.channels.some((c) => JSON.stringify(c.params) !== JSON.stringify(channel(base, c.id)?.params ?? c.params) || c.note !== (channel(base, c.id)?.note ?? c.note)),
      demo: () => {
        const ch = channel(doc(), 'ch-kick') ?? doc().channels[0]!;
        p().selectChannel(ch.id);
        const key = Object.keys(ch.params)[0];
        if (key) run(setChannelParam(ch.id, key, (ch.params[key] ?? 0) * 0.8 + 0.01));
        flash('.editor');
      },
    },
    {
      id: 'mute',
      target: '.seq__grid',
      title: t('Wycisz i solo', 'Mute and solo'),
      text: t('Przy każdym rzędzie są przyciski M (wycisz) i S (solo — gra tylko ten dźwięk). Kliknij M albo S przy dowolnym rzędzie i posłuchaj różnicy.', 'Each row has M (mute) and S (solo — only this sound plays) buttons. Click M or S on any row and hear the difference.'),
      check: ({ doc, base }) => doc.channels.some((c) => c.mute !== (channel(base, c.id)?.mute ?? false) || c.solo !== (channel(base, c.id)?.solo ?? false)),
      demo: () => (flash('.seq__grid'), run(setChannelProps('ch-hat', { mute: !channel(doc(), 'ch-hat')?.mute }))),
    },
    {
      id: 'unmute',
      target: '.seq__grid',
      title: t('Włącz z powrotem', 'Turn it back on'),
      text: t('Wyłącz M i S, żeby znowu grało wszystko.', 'Turn off M and S so everything plays again.'),
      check: ({ doc }) => doc.channels.every((c) => !c.mute && !c.solo),
      demo: () => run(...doc().channels.filter((c) => c.mute || c.solo).map((c) => setChannelProps(c.id, { mute: false, solo: false }))),
    },
    {
      id: 'pan',
      target: '.mixer',
      title: t('Panorama', 'Pan'),
      text: t('To mikser. Mała gałka „Pan” pod nazwą przesuwa dźwięk w lewo albo w prawo. Przesuń hi-hat trochę w bok — bit zrobi się szerszy (najlepiej słychać na słuchawkach).', 'This is the mixer. The small “Pan” knob under the name moves the sound left or right. Move the hi-hat a little to the side — the beat gets wider (best heard on headphones).'),
      workspace: 'mix',
      panel: 'mixer',
      check: ({ doc, base }) => doc.channels.some((c) => Math.abs(c.pan - (channel(base, c.id)?.pan ?? 0)) > 0.05),
      demo: () => (flash('.mixer'), run(setChannelProps('ch-hat', { pan: 0.35 }))),
    },
    {
      id: 'eq',
      target: '.mixer',
      title: t('Barwa i ściskanie', 'Tone and compression'),
      text: t('Gałki Low / Mid / High zmieniają barwę (basy, środek, góra), a „Comp” wyrównuje głośność i dodaje „mocy”. Pokręć którąś z nich na dowolnym pasku.', 'The Low / Mid / High knobs change the tone (bass, mids, highs), and “Comp” evens out volume and adds “power”. Turn one of them on any strip.'),
      check: ({ doc, base }) =>
        doc.channels.some((c) => {
          const b = channel(base, c.id)?.mix;
          return !!b && (c.mix.low !== b.low || c.mix.mid !== b.mid || c.mix.high !== b.high || c.mix.comp !== b.comp);
        }),
      demo: () => (flash('.mixer'), run(setChannelMix('ch-kick', { comp: 0.5, low: 3 }))),
    },
    {
      id: 'delay',
      target: '.mixer',
      title: t('Echo', 'Echo'),
      text: t('Gałka „Delay” wysyła dźwięk do wspólnego echa (po prawej jest jego pasek z czasem powtórzeń). Dodaj trochę echa do clapa.', 'The “Delay” knob sends the sound to the shared echo (its strip with the repeat time is on the right). Add a little echo to the clap.'),
      check: ({ doc, base }) => doc.channels.some((c) => c.mix.delay > (channel(base, c.id)?.mix.delay ?? 0) + 0.04),
      demo: () => (flash('.mixer'), run(setChannelMix('ch-clap', { delay: 0.3 }))),
    },
    {
      id: 'master',
      target: '.mixer',
      title: t('Master i miernik', 'Master and meter'),
      text: t('Ostatni pasek to Master — wszystko razem. Miernik LUFS pokazuje, jak głośny jest cały bit; jeśli świeci na czerwono, ścisz najgłośniejsze dźwięki. Limiter na Masterze pilnuje, żeby nic nie trzeszczało.', 'The last strip is the Master — everything together. The LUFS meter shows how loud the whole beat is; if it lights up red, turn down the loudest sounds. The limiter on the Master keeps anything from crackling.'),
      button: t('Dalej', 'Next'),
      free: true,
    },
    {
      id: 'done',
      title: t('Brzmi lepiej! 🎛️', 'Sounds better! 🎛️'),
      text: t('Umiesz dobierać dźwięki i je miksować. Następna lekcja: „Melodie i piano roll”.', 'You can choose sounds and mix them. Next lesson: “Melodies and piano roll”.'),
      button: t('Zakończ', 'Finish'),
      workspace: 'compose',
    },
  ],
};

// ---------------------------------------------------------------- Melodie i piano roll

export const MELODY: Lesson = {
  id: 'melody',
  title: t('Melodie i piano roll', 'Melodies and piano roll'),
  icon: '🎹',
  description: t('Rysowanie nut, tonacja i blokada skali, akordy, gotowe melodie, granie z klawiatury.', 'Drawing notes, key and scale lock, chords, ready-made melodies, playing from the keyboard.'),
  minutes: 8,
  practiceName: 'Lekcja — melodie (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: t('Melodie', 'Melodies'),
      text: t('Piano roll to siatka: w pionie wysokość dźwięku (klawisze pianina z lewej), w poziomie czas. Nauczysz się rysować melodie i akordy — bez znajomości nut.', 'The piano roll is a grid: vertically the pitch (piano keys on the left), horizontally time. You’ll learn to draw melodies and chords — without reading music.'),
      button: t('Zaczynamy', 'Let’s go'),
      workspace: 'compose',
      panel: 'browser',
    },
    {
      id: 'synth',
      target: '.browser',
      title: t('Instrument', 'Instrument'),
      text: t('Najpierw instrument. W Przeglądarce kliknij kategorię „Synth” i plus (+) przy dowolnym dźwięku (np. „Piano” albo „Bell”).', 'First an instrument. In the Browser click the “Synth” category and the plus (+) next to any sound (e.g. “Piano” or “Bell”).'),
      check: ({ doc, base }) => newMelodic(doc, base).length > 0,
      demo: () => (addSynth(), flash('.browser')),
    },
    {
      id: 'draw',
      target: '.piano',
      title: t('Narysuj melodię', 'Draw a melody'),
      text: t('Klikaj w siatce, żeby stawiać nuty (przeciągnij koniec nuty, żeby ją wydłużyć; prawy przycisk usuwa). Postaw co najmniej 4 nuty na różnych wysokościach.', 'Click in the grid to place notes (drag the end of a note to lengthen it; right-click deletes). Place at least 4 notes at different pitches.'),
      panel: 'pianoRoll',
      onEnter: () => p().setPiano({ tool: 'draw', chord: 'none' }),
      check: ({ doc }) => {
        const ch = melodicChannel(doc);
        return !!ch && notesOf(doc, ch.id) >= 4;
      },
      demo: () => {
        const ch = melodicChannel(doc());
        if (!ch) return;
        const r = 60 + doc().key.root;
        run(addNotes(ch.id, [note(r, 0, 12), note(r + 3, 12, 12), note(r + 7, 24, 12), note(r + 5, 36, 24)]));
        flash('.piano');
      },
    },
    {
      id: 'key',
      target: '[data-tour="key"]',
      title: t('Tonacja', 'Key'),
      text: t('Tonacja decyduje, które nuty do siebie pasują. Zmień ją w polu „Tonacja” — wszystkie nuty i tak będą brzmiały dobrze, bo włączona jest blokada skali (kłódka obok): program nie pozwala postawić fałszywej nuty.', 'The key decides which notes go together. Change it in the “Key” field — all notes will still sound good because scale lock is on (the padlock next to it): the app won’t let you place a wrong note.'),
      check: ({ doc, base }) => doc.key.root !== base.key.root || doc.key.mode !== base.key.mode,
      demo: () => (flash('[data-tour="key"]'), run(setKey({ root: (doc().key.root + 2) % 12, mode: doc().key.mode }))),
    },
    {
      id: 'chord',
      target: '[data-tour="chord"]',
      title: t('Akordy jednym kliknięciem', 'Chords in one click'),
      text: t('W polu „Akord” wybierz „triada” i kliknij w siatce — każde kliknięcie stawia cały akord (3 nuty). Postaw dwa akordy.', 'In the “Chord” field choose “triad” and click in the grid — each click places a whole chord (3 notes). Place two chords.'),
      onEnter: () => p().setPiano({ tool: 'draw' }),
      check: ({ doc, base }) => {
        const ch = melodicChannel(doc);
        return !!ch && notesOf(doc, ch.id) >= notesOf(base, ch.id) + 5;
      },
      demo: () => {
        const ch = melodicChannel(doc());
        if (!ch) return;
        p().setPiano({ chord: 'triad' });
        const r = 60 + doc().key.root;
        run(addNotes(ch.id, [r, r + 3, r + 7].map((x) => note(x, 48, 24)).concat([r - 2, r + 2, r + 5].map((x) => note(x, 96, 24)))));
        flash('.piano');
      },
    },
    {
      id: 'ideas',
      target: '[data-tour="piano-ideas"]',
      title: t('Gotowa melodia', 'Ready-made melody'),
      text: t('Nie masz pomysłu? Kliknij „Pomysły” — program zaproponuje melodie, akordy i basy pasujące do tonacji.', 'No idea? Click “Ideas” — the app suggests melodies, chords and basses that fit the key.'),
      onEnter: () => p().setPiano({ chord: 'none' }),
      check: ({ dialog }) => dialog === 'ideas',
      demo: () => (flash('[data-tour="piano-ideas"]'), openIdeas('melody')),
    },
    {
      id: 'ideasUse',
      target: '.ideas',
      title: t('Wybierz i wstaw', 'Pick and insert'),
      text: t('Wybierz styl, posłuchaj (▶), a gdy coś Ci się spodoba — „Wstaw”. Możesz losować do skutku. Kiedy skończysz, zamknij okno.', 'Pick a style, listen (▶), and when you like something — “Insert”. You can keep rolling until it fits. When you’re done, close the window.'),
      check: ({ dialog, doc, base }) => dialog === null && totalNotes(doc) !== totalNotes(base),
      demo: () => {
        const ch = melodicChannel(doc());
        if (ch) {
          const r = 72 + doc().key.root;
          run(addNotes(ch.id, [note(r, 128, 12), note(r - 2, 140, 12), note(r - 5, 152, 24)]));
        }
        dialogs().show(null);
      },
    },
    {
      id: 'keys',
      target: '.piano',
      title: t('Graj z klawiatury', 'Play from the keyboard'),
      text: t('Klawisze Z S X D C V G B H N J M grają jak pianino (dolny rząd = białe, górny = czarne), a Q 2 W 3 E… to oktawa wyżej. Spróbuj zagrać kilka dźwięków. „Ludzko” rozrzuca nuty minimalnie w czasie i sile — brzmi mniej jak robot.', 'The keys Z S X D C V G B H N J M play like a piano (bottom row = white, top = black), and Q 2 W 3 E… are an octave higher. Try playing a few notes. “Humanize” scatters notes slightly in timing and velocity — it sounds less robotic.'),
      button: t('Dalej', 'Next'),
      free: true,
    },
    {
      id: 'done',
      title: t('Masz melodię! 🎹', 'You’ve got a melody! 🎹'),
      text: t('Umiesz rysować nuty, akordy i korzystać z gotowych pomysłów. Następna lekcja: „Układanie utworu”.', 'You can draw notes and chords and use ready-made ideas. Next lesson: “Arranging a song”.'),
      button: t('Zakończ', 'Finish'),
    },
  ],
};

// ---------------------------------------------------------------- Układanie utworu

export const ARRANGE: Lesson = {
  id: 'arrange',
  title: t('Układanie utworu', 'Arranging a song'),
  icon: '🧩',
  description: t('Playlista, tryb Utwór, automatyzacja, pojedyncze dźwięki (producer tag) i przewijanie.', 'Playlist, Song mode, automation, single sounds (producer tag) and scrolling.'),
  minutes: 7,
  practice: fromTemplate('trap-140', false),
  practiceName: 'Lekcja — układanie (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: t('Z pętli robimy utwór', 'From a loop to a song'),
      text: t('Masz gotowy refren w dwóch wersjach (patterny „Refren” i „Refren B”), ale pustą playlistę. Ułożysz z nich cały utwór: intro, zwrotki, refreny, zakończenie.', 'You have a chorus ready in two versions (patterns “Refren” and “Refren B”), but an empty playlist. You’ll build a whole song from them: intro, verses, choruses, outro.'),
      button: t('Zaczynamy', 'Let’s go'),
      workspace: 'arrange',
      panel: 'playlist',
    },
    {
      id: 'clips',
      target: '.playlist',
      title: t('Postaw klipy', 'Place clips'),
      text: t('W polu „Pędzel” wybierz pattern i klikaj w pustych miejscach ścieżek — każde kliknięcie stawia klip. Postaw co najmniej 4 klipy z obu patternów. Klip przesuwasz przeciągając, prawy przycisk usuwa.', 'In the “Brush” field pick a pattern and click empty spots on the tracks — each click places a clip. Place at least 4 clips from both patterns. Drag a clip to move it; right-click deletes.'),
      check: ({ doc }) => doc.arrangement.clips.filter((c) => !c.channelId).length >= 4 && new Set(doc.arrangement.clips.map((c) => c.patternId).filter(Boolean)).size >= 2,
      demo: () => {
        const ps = doc().patterns;
        const order = [ps[0]!, ps[1] ?? ps[0]!, ps[0]!, ps[1] ?? ps[0]!];
        let at = 0;
        run(
          ...order.map((pt) => {
            const c = addClip({ id: newId('clip'), patternId: pt.id, track: 0, start: at, length: pt.length });
            at += pt.length;
            return c;
          }),
        );
        flash('.playlist');
      },
    },
    {
      id: 'song',
      target: '.transport',
      title: t('Posłuchaj całości', 'Listen to the whole thing'),
      text: t('Przełącz na „Utwór” obok Play i naciśnij Play — gra cała playlista od lewej do prawej.', 'Switch to “Song” next to Play and press Play — the whole playlist plays from left to right.'),
      onEnter: () => p().setPlaying(false),
      check: ({ playMode, playing }) => playMode === 'song' && playing,
      demo: () => {
        p().setPlayMode('song');
        p().setPlaying(true);
      },
    },
    {
      id: 'lane',
      target: '[data-tour="add-lane"]',
      title: t('Automatyzacja', 'Automation'),
      text: t('Automatyzacja to zmiana w czasie, np. narastająca głośność w intro. Kliknij „+ Automatyzacja” — pod ścieżkami pojawi się linia.', 'Automation is a change over time, e.g. a rising volume in the intro. Click “+ Automation” — a lane appears under the tracks.'),
      onEnter: () => p().setPlaying(false),
      check: ({ doc, base }) => doc.arrangement.lanes.length > base.arrangement.lanes.length,
      demo: () => {
        const ch = doc().channels[0];
        run(addLane(ch ? { kind: 'channel', channelId: ch.id, param: 'volume' } : { kind: 'master', param: 'volume' }));
        flash('[data-tour="add-lane"]');
      },
    },
    {
      id: 'points',
      target: '.playlist',
      title: t('Narysuj zmianę', 'Draw a change'),
      text: t('Klikaj na linii automatyzacji, żeby stawiać punkty (wyżej = głośniej). Zrób np. narastanie: nisko na początku, wysoko po kilku taktach.', 'Click on the automation lane to place points (higher = louder). Make e.g. a rise: low at the start, high after a few bars.'),
      check: ({ doc, base }) => doc.arrangement.lanes.some((l) => JSON.stringify(l.points) !== JSON.stringify(base.arrangement.lanes.find((b) => b.id === l.id)?.points ?? [])),
      demo: () => {
        const lane = doc().arrangement.lanes.at(-1);
        if (lane)
          run(
            setLanePoints(lane.id, [
              { step: 0, value: 0.1 },
              { step: 64, value: 0.9 },
            ]),
          );
        flash('.playlist');
      },
    },
    {
      id: 'tag',
      target: '[data-tour="add-sound"]',
      title: t('Pojedynczy dźwięk (producer tag)', 'Single sound (producer tag)'),
      text: t('Pędzel może też stawiać pojedynczy dźwięk — np. Twój producer tag, przejście albo okrzyk. „+ Dźwięk” dodaje plik z dysku; możesz też w polu „Pędzel” wybrać dowolny dźwięk z projektu (grupa „Dźwięki”) i kliknąć na ścieżce.', 'The brush can also place a single sound — e.g. your producer tag, a transition or a shout. “+ Sound” adds a file from disk; you can also pick any sound from the project in the “Brush” field and click on a track.'),
      check: ({ doc }) => doc.arrangement.clips.some((c) => !!c.channelId),
      demo: () => {
        const ch = doc().channels.find((c) => /open|clap/i.test(c.name)) ?? doc().channels[1]!;
        run(addClip({ id: newId('clip'), patternId: '', channelId: ch.id, track: 3, start: 0, length: 16 }));
        flash('.playlist');
      },
    },
    {
      id: 'scroll',
      target: '.hscroll',
      title: t('Przewijanie i powiększanie', 'Scrolling and zooming'),
      text: t('Pod playlistą jest suwak: przeciągnij go, żeby przewinąć utwór, a końce suwaka — żeby powiększyć albo pomniejszyć. Kółko myszy z Ctrl też powiększa.', 'Under the playlist there’s a slider: drag it to scroll the song, and drag its ends to zoom in or out. Ctrl + mouse wheel zooms too.'),
      button: t('Dalej', 'Next'),
      free: true,
    },
    {
      id: 'auto',
      target: '.topbar__actions',
      title: t('Ułóż za mnie', 'Arrange it for me'),
      text: t('W Gotowych pomysłach (F2) w zakładce „Układ utworu” jest przycisk, który sam układa intro, zwrotki, refreny i zakończenie. Warto wypróbować na własnym bicie.', 'In Ready-made ideas (F2), the “Whole song” tab has a button that lays out intro, verses, choruses and outro by itself. Worth trying on your own beat.'),
      button: t('Dalej', 'Next'),
    },
    {
      id: 'done',
      title: t('Masz cały utwór! 🧩', 'You’ve got a whole song! 🧩'),
      text: t('Umiesz układać utwór, automatyzować i wstawiać pojedyncze dźwięki. Następna lekcja: „Voice Studio”.', 'You can arrange a song, automate and insert single sounds. Next lesson: “Voice Studio”.'),
      button: t('Zakończ', 'Finish'),
    },
  ],
};

// ---------------------------------------------------------------- Voice Studio

export const VOICE: Lesson = {
  id: 'voice',
  title: t('Voice Studio — wokal i efekty', 'Voice Studio — vocals and effects'),
  icon: '🎤',
  description: t('Presety wokalu, automatyczne strojenie, efekty (także nowe: przester, filtr, lo-fi, chorus, dubel, phaser), nagrywanie, A/B.', 'Vocal presets, pitch correction, effects (including the new ones: distortion, filter, lo-fi, chorus, double, phaser), recording, A/B.'),
  minutes: 8,
  practice: fromTemplate('trap-140'),
  practiceName: 'Lekcja — wokal (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: t('Voice Studio', 'Voice Studio'),
      text: t('Tu nagrywasz głos do bitu i robisz z niego brzmienie jak z radia. Załóż słuchawki (bez nich mikrofon nagra też bit z głośników). Nagrywać nie musisz — wszystkie efekty możesz poznać i bez tego.', 'Here you record vocals for the beat and make them sound radio-ready. Put on headphones (without them the microphone also records the beat from the speakers). You don’t have to record — you can explore all the effects without it.'),
      button: t('Zaczynamy', 'Let’s go'),
      workspace: 'vocal',
      panel: 'voice',
    },
    {
      id: 'preset',
      target: '[data-tour="voice-rack"]',
      title: t('Preset — gotowe brzmienie', 'Preset — a ready-made sound'),
      text: t('W karcie „Rack efektów” rozwiń listę „Wybierz preset…” i wybierz dowolny, np. „Trap Tune” albo „Szeroki (dubel + chorus)”. Preset ustawia od razu wszystkie efekty.', 'In the “Effects rack” card open the “Choose a preset…” list and pick any, e.g. “Trap Tune” or “Wide (double + chorus)”. A preset sets all the effects at once.'),
      check: (c) => voiceSettings(c, 'doc') !== voiceSettings(c, 'base'),
      demo: () => (flash('[data-tour="voice-rack"]'), run(setVoiceSettings((s) => VOICE_PRESETS.wide(s), 'Preset wokalu'))),
    },
    {
      id: 'tune',
      target: '[data-tour="voice-tune"]',
      title: t('Automatyczne strojenie', 'Pitch correction'),
      text: t('Karta „Automatyczne strojenie”: dociąga głos do nut z tonacji bitu. Wybierz gotowe strojenie z listy (od „Naturalne” po „Robot”) albo pokręć „Szybkość” — im szybciej, tym bardziej słychać efekt.', 'The “Pitch correction” card pulls the voice to the notes of the beat’s key. Pick a tuning preset from the list (from “Natural” to “Robot”) or turn “Speed” — the faster, the more audible the effect.'),
      check: ({ doc, base }) => JSON.stringify(doc.voice?.settings.tune) !== JSON.stringify(base.voice?.settings.tune),
      demo: () => (flash('[data-tour="voice-tune"]'), run(setVoiceSettings((s) => ({ ...s, tune: { ...s.tune, ...TUNE_PRESETS.hard } }), 'Strojenie'))),
    },
    {
      id: 'creative',
      target: '[data-tour="voice-rack"]',
      title: t('Efekty kreatywne', 'Creative effects'),
      text: t('W racku są też efekty oznaczone „kreatywny”: Przester, Filtr (telefon, megafon, spod wody), Lo-fi, Chorus, Dubel i Phaser. Włącz przełącznikiem dowolny z nich — pojawią się jego gałki.', 'The rack also has effects marked “creative”: Distortion, Filter (phone, megaphone, underwater), Lo-fi, Chorus, Double and Phaser. Turn any of them on with its switch — its knobs appear.'),
      check: ({ doc, base }) => (['sat', 'filter', 'lofi', 'chorus', 'double', 'phaser'] as const).some((k) => !!doc.voice?.settings[k].on && !base.voice?.settings[k].on),
      demo: () => {
        const cur = doc().voice?.settings;
        const k = (['phaser', 'filter', 'sat', 'lofi'] as const).find((x) => !cur?.[x].on) ?? 'phaser';
        run(setVoiceSettings((s) => ({ ...s, [k]: { ...s[k], on: true } }), 'Efekt kreatywny'));
        flash(`[data-fx="${k}"]`);
      },
    },
    {
      id: 'order',
      target: '[data-tour="voice-rack"]',
      title: t('Kolejność ma znaczenie', 'Order matters'),
      text: t('Efekty działają z góry na dół. Strzałkami ↑ ↓ zmień kolejność któregoś efektu — np. przester przed EQ brzmi inaczej niż po nim.', 'Effects run from top to bottom. Use the ↑ ↓ arrows to change the order of an effect — e.g. distortion before the EQ sounds different than after it.'),
      check: ({ doc, base }) => JSON.stringify(doc.voice?.settings.order) !== JSON.stringify(base.voice?.settings.order),
      demo: () =>
        run(
          setVoiceSettings((s) => {
            const o = [...s.order];
            [o[0], o[1]] = [o[1]!, o[0]!];
            return { ...s, order: o };
          }, t('Kolejność efektów', 'Effect order')),
        ),
    },
    {
      id: 'record',
      target: '.voice__bar--transport',
      title: t('Nagraj kilka słów', 'Record a few words'),
      text: t('Kliknij „Włącz mikrofon”, a potem czerwony ● — nagrywasz razem z bitem; ■ kończy. Na fali możesz ciąć (S), przycinać krawędzie i wyciszać początek/koniec. Bez mikrofonu kliknij „Dalej bez nagrywania”.', 'Click “Turn on microphone”, then the red ● — you record along with the beat; ■ stops. On the waveform you can cut (S), trim the edges and fade the start/end. Without a microphone click “Continue without recording”.'),
      button: t('Dalej bez nagrywania', 'Continue without recording'),
      check: ({ doc, base }) => (doc.voice?.clips.length ?? 0) > (base.voice?.clips.length ?? 0),
    },
    {
      id: 'ab',
      target: '.voice__bar--transport',
      title: t('Porównaj A/B', 'Compare A/B'),
      text: t('Przycisk A/B przełącza między surowym głosem a głosem z efektami — tak sprawdzisz, czy obróbka naprawdę pomaga. Kliknij A/B.', 'The A/B button switches between the raw voice and the processed one — that’s how you check the processing really helps. Click A/B.'),
      check: ({ doc, base }) => (doc.voice?.settings.bypass ?? false) !== (base.voice?.settings.bypass ?? false),
      demo: () => run(setVoiceSettings((s) => ({ ...s, bypass: !s.bypass }), 'A/B')),
    },
    {
      id: 'output',
      target: '[data-tour="voice-output"]',
      title: t('Wyjście i eksport', 'Output and export'),
      text: t('W „Wyjściu” ustawisz głośność wokalu względem bitu i zapiszesz sam wokal albo wokal razem z bitem (WAV lub OGG). Pamiętaj, żeby wyłączyć A/B przed eksportem!', 'In “Output” you set the vocal volume relative to the beat and save vocals alone or vocals with the beat (WAV or OGG). Remember to turn off A/B before exporting!'),
      button: t('Dalej', 'Next'),
      onEnter: () => {
        if (doc().voice?.settings.bypass) run(setVoiceSettings((s) => ({ ...s, bypass: false }), 'A/B'));
      },
    },
    {
      id: 'done',
      title: t('Brzmisz jak gwiazda! 🎤', 'You sound like a star! 🎤'),
      text: t('Znasz presety, automatyczne strojenie i wszystkie efekty. Pobaw się presetami „Megafon”, „Kaseta” czy „Psychodela” na własnym nagraniu.', 'You know the presets, pitch correction and all the effects. Play with the “Megaphone”, “Cassette” or “Psychedelic” presets on your own recording.'),
      button: t('Zakończ', 'Finish'),
    },
  ],
};

// ---------------------------------------------------------------- Wygląd i skróty

export const LOOK: Lesson = {
  id: 'look',
  title: t('Wygląd i skróty', 'Looks and shortcuts'),
  icon: '🎨',
  description: t('Palety kolorów, losowy wygląd, animacje, czcionka, ruchome tło, rozmiary i własne skróty.', 'Colour palettes, random look, animations, font, moving background, sizes and your own shortcuts.'),
  minutes: 5,
  practice: 'none',
  steps: [
    {
      id: 'intro',
      title: t('Zrób program po swojemu', 'Make the app your own'),
      text: t('Wszystko, co tu zmienisz, zapisuje się jako Twój własny motyw — fabryczne zostają nietknięte, a każdą dużą zmianę można cofnąć. Ta lekcja działa na Twoim bieżącym projekcie (nic w nim nie zmienia).', 'Everything you change here is saved as your own theme — the built-in ones stay untouched, and every big change can be undone. This lesson works on your current project (it changes nothing in it).'),
      button: t('Zaczynamy', 'Let’s go'),
    },
    {
      id: 'open',
      target: '[data-tour="settings"]',
      title: t('Otwórz ustawienia', 'Open settings'),
      text: t('Kliknij „Ustawienia” w prawym górnym rogu.', 'Click “Settings” in the top right corner.'),
      check: ({ drawer }) => drawer,
      demo: () => (flash('[data-tour="settings"]'), dialogs().toggleDrawer(true, 'theme')),
    },
    {
      id: 'palette',
      target: '[data-tour="theme-quick"]',
      title: t('Gotowe palety', 'Ready-made palettes'),
      text: t('Kliknij dowolną paletę, np. „Ocean” albo „Neon” — zmieni akcent, tła i kolory dźwięków naraz.', 'Click any palette, e.g. “Ocean” or “Neon” — it changes the accent, backgrounds and sound colours at once.'),
      onEnter: () => dialogs().toggleDrawer(true, 'theme'),
      check: ({ theme, baseTheme }) => accent(theme) !== accent(baseTheme),
      demo: () => {
        const cur = accent(useTheme.getState().current);
        const pal = PALETTES.find((x) => x.accent !== cur)!;
        applyPaletteToTheme(pal, pal.name);
      },
    },
    {
      id: 'random',
      target: '[data-tour="theme-quick"]',
      title: t('Losuj', 'Randomize'),
      text: t('„🎲 Losuj wygląd” daje losowe, zawsze czytelne kolory. Kliknij kilka razy. Jeśli coś Ci się nie spodoba — „Cofnij” przywraca poprzedni wygląd.', '“🎲 Random look” gives random, always readable colours. Click a few times. If you don’t like something, “Undo” brings back the previous look.'),
      check: ({ theme, baseTheme }) => accent(theme) !== accent(baseTheme),
      demo: () => randomTheme('losowanie'),
    },
    {
      id: 'anim',
      target: '[data-tour="theme-motion"]',
      title: t('Animacje', 'Animations'),
      text: t('Wybierz ilość animacji: „Żywe” = podskakujące kratki, pulsujący przycisk Graj i unoszące się karty. „Wyłączone” — gdy wolisz spokój. Suwak „Tempo” je przyspiesza lub zwalnia, a „Poświata” rozświetla włączone kratki.', 'Choose the amount of animation: “Lively” = bouncing steps, a pulsing Play button and lifting cards. “Off” — when you prefer calm. The “Speed” slider speeds them up or slows them down, and “Glow” lights up active steps.'),
      check: ({ theme, baseTheme }) => {
        const a = themeAdjust(theme);
        const b = themeAdjust(baseTheme);
        return a.anim !== b.anim || a.speed !== b.speed || a.glow !== b.glow;
      },
      demo: () => {
        const a = curAdjust();
        const anim = a.anim === 'lively' ? 'normal' : 'lively';
        setAdjust({ anim, reduceMotion: false, glow: a.glow >= 0.6 ? 0.35 : 0.7 });
      },
    },
    {
      id: 'backdrop',
      target: '[data-tour="theme-look"]',
      title: t('Tło i przezroczystość', 'Background and transparency'),
      text: t('W „Wyglądzie” wybierz tło „Zorza (ruchoma)” i zmniejsz „Krycie paneli” — panele zaczną prześwitywać i zobaczysz płynące kolory.', 'In “Look” choose the “Aurora (moving)” background and lower “Panel opacity” — the panels become see-through and you’ll see flowing colours.'),
      check: ({ theme, baseTheme }) => {
        const a = themeAdjust(theme);
        const b = themeAdjust(baseTheme);
        return a.backdrop !== b.backdrop || a.panelAlpha !== b.panelAlpha;
      },
      demo: () => {
        const a = curAdjust();
        setAdjust({ backdrop: a.backdrop === 'aurora' ? 'theme' : 'aurora', panelAlpha: a.panelAlpha > 0.8 ? 0.75 : 0.9 });
      },
    },
    {
      id: 'font',
      target: '[data-tour="theme-look"]',
      title: t('Czcionka i kratki', 'Font and steps'),
      text: t('Zmień czcionkę (np. „Bahnschrift” albo zabawny „Comic Sans”) albo kształt kratek sekwencera (kwadraty, zaokrąglone, kółka).', 'Change the font (e.g. “Bahnschrift” or playful “Comic Sans”) or the shape of the sequencer steps (squares, rounded, circles).'),
      check: ({ theme, baseTheme }) => {
        const a = themeAdjust(theme);
        const b = themeAdjust(baseTheme);
        return a.font !== b.font || a.stepShape !== b.stepShape;
      },
      demo: () => {
        const a = curAdjust();
        setAdjust({ font: a.font === 'bahnschrift' ? 'segoe' : 'bahnschrift', stepShape: a.stepShape === 'rounded' ? 'round' : 'rounded' });
      },
    },
    {
      id: 'sizes',
      target: '[data-tour="theme-sizes"]',
      title: t('Rozmiary', 'Sizes'),
      text: t('Suwaki „Rozmiary” powiększają tekst, przyciski i kratki (przydatne na dużym monitorze) albo zagęszczają wszystko na małym laptopie. Przesuń któryś. Dwuklik na suwaku wraca do 100%.', 'The “Sizes” sliders enlarge text, buttons and steps (handy on a big monitor) or pack everything tighter on a small laptop. Move one. Double-clicking a slider returns it to 100%.'),
      check: ({ theme, baseTheme }) => {
        const a = themeAdjust(theme);
        const b = themeAdjust(baseTheme);
        return a.text !== b.text || a.density !== b.density || a.radius !== b.radius;
      },
      demo: () => setAdjust({ text: curAdjust().text >= 1.05 ? 1 : 1.1 }),
    },
    {
      id: 'keys',
      target: '.drawer',
      title: t('Własne skróty', 'Your own shortcuts'),
      text: t('Przejdź na zakładkę „Skróty” u góry ustawień. Kliknij dowolny skrót i naciśnij nowe klawisze — tak ustawisz program pod siebie.', 'Go to the “Shortcuts” tab at the top of the settings. Click any shortcut and press new keys — that’s how you set the app up your way.'),
      check: ({ drawerTab }) => drawerTab === 'keys',
      demo: () => dialogs().setDrawerTab('keys'),
    },
    {
      id: 'done',
      title: t('Program jest Twój! 🎨', 'The app is yours! 🎨'),
      text: t('Wszystko zapisuje się samo. „↺ Przywróć fabryczny” w ustawieniach zawsze wraca do początku (też z możliwością cofnięcia).', 'Everything saves itself. “↺ Restore factory” in the settings always goes back to the start (also undoable).'),
      button: t('Zakończ', 'Finish'),
      onEnter: () => dialogs().setDrawerTab('theme'),
    },
  ],
};

// ---------------------------------------------------------------- Moje bity i pliki

export const FILES: Lesson = {
  id: 'files',
  title: t('Moje bity, zapis i eksport', 'My beats, saving and export'),
  icon: '💾',
  description: t('Nazywanie bitu, biblioteka „Moje bity”, szablony, eksport do WAV i import.', 'Naming a beat, the “My beats” library, templates, export to WAV and import.'),
  minutes: 5,
  practice: fromTemplate('boombap-90'),
  practiceName: 'Lekcja — pliki (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: t('Twoje bity', 'Your beats'),
      text: t('Pokażę, jak nazywać i znajdować bity, zaczynać od szablonu i zapisywać muzykę do pliku. Projekt zapisuje się sam — nie musisz się bać, że coś zginie.', 'I’ll show you how to name and find beats, start from a template and save music to a file. The project saves itself — no need to worry about losing anything.'),
      button: t('Zaczynamy', 'Let’s go'),
      workspace: 'compose',
    },
    {
      id: 'save',
      target: '.filemenu',
      title: t('Nadaj nazwę', 'Give it a name'),
      text: t('Naciśnij Ctrl+S (albo Plik → Zapisz jako…). Program zapyta o nazwę bitu.', 'Press Ctrl+S (or File → Save as…). The app asks for the beat’s name.'),
      check: ({ dialog }) => dialog === 'saveAs',
      demo: () => (flash('.filemenu'), dialogs().show('saveAs')),
    },
    {
      id: 'saveDone',
      target: '.modal__box',
      title: t('Wpisz nazwę', 'Type a name'),
      text: t('Wpisz dowolną nazwę i kliknij „Zapisz” (albo „Anuluj”, jeśli tylko oglądasz). Nazwę zmienisz też później, klikając ją w menu Plik.', 'Type any name and click “Save” (or “Cancel” if you’re just looking). You can change the name later by clicking it next to the File menu.'),
      check: ({ dialog }) => dialog === null,
      demo: () => dialogs().show(null),
    },
    {
      id: 'library',
      target: '.filemenu',
      title: t('Moje bity', 'My beats'),
      text: t('Wszystkie Twoje bity są w panelu „Moje bity”. Otwórz go: Plik → „Moje bity (otwórz)…”.', 'All your beats are in the “My beats” panel. Open it: File → “My beats (open)…”.'),
      check: ({ shownPanels }) => shownPanels.includes('beats'),
      demo: () => p().showPanel('beats'),
    },
    {
      id: 'libraryUse',
      target: '.beats',
      title: t('Biblioteka', 'Library'),
      text: t('Tu możesz posłuchać bitu bez otwierania (▶), wyszukać po nazwie, zmienić nazwę, zrobić kopię albo usunąć — usunięte trafiają do „Ostatnio usunięte”, skąd można je przywrócić.', 'Here you can listen to a beat without opening it (▶), search by name, rename, copy or delete — deleted beats go to “Recently deleted”, where they can be restored.'),
      button: t('Dalej', 'Next'),
      free: true,
    },
    {
      id: 'new',
      target: '.filemenu',
      title: t('Nowy z szablonu', 'New from a template'),
      text: t('Plik → „Nowy…” pokazuje ponad 20 gotowych bitów (trap, drill, boom bap, lo-fi…), które możesz posłuchać i od razu przerobić. Otwórz to okno.', 'File → “New…” shows over 20 ready-made beats (trap, drill, boom bap, lo-fi…) that you can listen to and rework right away. Open that window.'),
      check: ({ dialog }) => dialog === 'new',
      demo: () => dialogs().show('new'),
    },
    {
      id: 'export',
      target: '.filemenu',
      title: t('Eksport do WAV', 'Export to WAV'),
      text: t('Zamknij okno szablonów (Anuluj). Gotowy bit zapiszesz do pliku: Plik → „Eksport WAV…” (Ctrl+E) → „Eksportuj”. Taki plik wyślesz każdemu albo wrzucisz do internetu.', 'Close the templates window (Cancel). Save a finished beat to a file: File → “Export WAV…” (Ctrl+E) → “Export”. You can send that file to anyone or upload it.'),
      onEnter: () => dialogs().show(null),
      check: ({ exported }) => exported,
      demo: () => exportForMe(),
    },
    {
      id: 'import',
      target: '.filemenu',
      title: t('Import', 'Import'),
      text: t('„Importuj bit” otwiera pliki MIDI i projekty FL Studio, a w Przeglądarce „Importuj audio…” dodaje Twoje sample. Twoje projekty są w Dokumentach, w folderze „Słuchaj Bażancie” — gdy wyślesz komuś program, nie dostanie Twoich bitów.', '“Import beat” opens MIDI files and FL Studio projects, and “Import audio…” in the Browser adds your own samples. Your projects are in Documents, in the “Słuchaj Bażancie” folder — if you send the app to someone, they won’t get your beats.'),
      button: t('Dalej', 'Next'),
    },
    {
      id: 'done',
      title: t('Gotowe! 💾', 'Done! 💾'),
      text: t('Wiesz, gdzie są Twoje bity i jak je zapisać do pliku. To była ostatnia lekcja — powodzenia z bitami!', 'You know where your beats are and how to save them to a file. That was the last lesson — good luck with your beats!'),
      button: t('Zakończ', 'Finish'),
    },
  ],
};

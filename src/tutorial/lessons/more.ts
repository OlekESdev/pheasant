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
  title: 'Wycieczka po programie',
  icon: '🧭',
  description: 'Gdzie co jest: przestrzenie robocze, odtwarzanie, tempo, wyszukiwarka poleceń, pomoc i ustawienia.',
  minutes: 5,
  practice: fromTemplate('trap-140'),
  practiceName: 'Lekcja — wycieczka (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: 'Krótka wycieczka',
      text: 'Pokażę Ci, gdzie co jest. Na ćwiczenie dostajesz gotowy bit, więc możesz śmiało klikać wszystko — nic nie zepsujesz. W każdej chwili możesz zwinąć to okienko (przycisk „–”) i swobodnie poklikać.',
      button: 'Zaczynamy',
      workspace: 'compose',
    },
    {
      id: 'workspaces',
      target: '[data-tour="workspaces"]',
      title: 'Przestrzenie robocze',
      text: 'U góry są cztery przestrzenie: Komponowanie, Aranżacja, Miks i Wokal. Każda pokazuje inny zestaw paneli. Kliknij „Miks”.',
      check: ({ workspace }) => workspace === 'mix',
      demo: () => (flash('[data-tour="workspaces"]'), p().setWorkspace('mix')),
    },
    {
      id: 'back',
      target: '[data-tour="workspaces"]',
      title: 'I z powrotem',
      text: 'Widzisz? Teraz na środku jest mikser. Wróć do „Komponowanie” — tam powstaje rytm i melodia.',
      check: ({ workspace }) => workspace === 'compose',
      demo: () => p().setWorkspace('compose'),
    },
    {
      id: 'play',
      target: '.transport__play',
      title: 'Odtwarzanie',
      text: 'Naciśnij Play (albo spację), żeby posłuchać gotowego bitu.',
      check: ({ playing }) => playing,
      demo: () => (flash('.transport__play'), p().setPlaying(true)),
    },
    {
      id: 'bpm',
      target: '.bpm',
      title: 'Tempo (BPM)',
      text: 'BPM to tempo — ile uderzeń na minutę. Złap liczbę myszą i przeciągnij w górę albo w dół (albo kliknij i wpisz). Słychać od razu.',
      check: ({ doc, base }) => doc.bpm !== base.bpm,
      demo: () => (flash('.bpm'), run(setBpm(doc().bpm + 10))),
    },
    {
      id: 'panels',
      target: '.dock-area',
      title: 'Panele',
      text: 'Każdy panel możesz złapać za zakładkę i przeciągnąć w inne miejsce, a dwuklik na zakładce powiększa go na cały ekran. Przycisk „Układ” u góry przywraca porządek. Spróbuj — a potem kliknij „Dalej”.',
      button: 'Dalej',
      free: true,
    },
    {
      id: 'palette',
      target: '[data-tour="palette"]',
      title: 'Wyszukiwarka poleceń',
      text: 'Lupa (albo Ctrl+K) otwiera wyszukiwarkę wszystkich poleceń programu. Otwórz ją.',
      check: ({ dialog }) => dialog === 'palette',
      demo: () => (flash('[data-tour="palette"]'), dialogs().show('palette')),
    },
    {
      id: 'paletteUse',
      target: '.palette',
      title: 'Wpisz, czego szukasz',
      text: 'Wpisz np. „mikser”, „eksport” albo „glass” i naciśnij Enter. Esc zamyka okno. Kiedy skończysz, zamknij wyszukiwarkę.',
      check: ({ dialog }) => dialog === null,
      demo: () => dialogs().show(null),
    },
    {
      id: 'ideas',
      target: '.topbar__actions',
      title: 'Gotowe pomysły (F2)',
      text: 'Brak pomysłu? F2 otwiera Gotowe pomysły: melodie, akordy, basy, rytmy i cały układ utworu jednym kliknięciem. Naciśnij F2 (albo Pomoc → Gotowe pomysły).',
      check: ({ dialog }) => dialog === 'ideas',
      demo: () => openIdeas('melody'),
    },
    {
      id: 'howto',
      target: '.topbar__actions',
      title: 'Jak to zrobić? (F3)',
      text: 'F3 to spis odpowiedzi na pytania typu „jak dodać wokal?” — z przyciskiem, który od razu zabiera we właściwe miejsce. Naciśnij F3.',
      onEnter: () => dialogs().show(null),
      check: ({ dialog }) => dialog === 'howto',
      demo: () => dialogs().show('howto'),
    },
    {
      id: 'settings',
      target: '[data-tour="settings"]',
      title: 'Ustawienia',
      text: 'W „Ustawieniach” zmienisz wygląd programu (kolory, animacje, czcionkę, tło) i skróty klawiszowe. Otwórz je — wszystkiego nauczysz się w lekcji „Wygląd i skróty”.',
      onEnter: () => dialogs().show(null),
      check: ({ drawer }) => drawer,
      demo: () => (flash('[data-tour="settings"]'), dialogs().toggleDrawer(true, 'theme')),
    },
    {
      id: 'status',
      target: '.statusbar',
      title: 'Pasek stanu',
      text: 'Na samym dole widać, czy projekt jest zapisany, jak działa dźwięk i czy coś jest za głośno. Projekt zapisuje się sam co chwilę.',
      button: 'Dalej',
      onEnter: () => dialogs().toggleDrawer(false),
    },
    {
      id: 'done',
      title: 'Znasz już program! 🧭',
      text: 'Teraz wybierz kolejną lekcję w Centrum nauki (menu Pomoc). Polecam „Pierwszy bit”, jeśli jeszcze go nie zrobiłeś.',
      button: 'Zakończ',
    },
  ],
};

// ---------------------------------------------------------------- Dźwięki i mikser

export const SOUND: Lesson = {
  id: 'sound',
  title: 'Dźwięki i mikser',
  icon: '🎛️',
  description: 'Wybieranie i dodawanie dźwięków, edytor dźwięku, wyciszanie, panorama, EQ, kompresja i efekty.',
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
      title: 'Dźwięki i mikser',
      text: 'Masz gotowy prosty rytm. Nauczysz się dobierać dźwięki, zmieniać ich brzmienie i miksować — czyli ustawiać, co ma być głośno, co cicho, co z lewej, a co z prawej.',
      button: 'Zaczynamy',
      workspace: 'compose',
      panel: 'browser',
    },
    {
      id: 'listen',
      target: '.browser',
      title: 'Przeglądarka dźwięków',
      text: 'Kliknij nazwę dźwięku, żeby go posłuchać. Kategorie (Kick, Snare, Hi-hat…) i wyszukiwarka zawężają listę — wpisz np. „drill” albo „lo-fi”. Posłuchaj kilku, a potem kliknij „Dalej”.',
      button: 'Dalej',
      free: true,
      panel: 'browser',
    },
    {
      id: 'add',
      target: '.browser',
      title: 'Dodaj dźwięk',
      text: 'Kliknij plus (+) przy dźwięku, który Ci się podoba — np. coś z kategorii „Perc” (przeszkadzajki). Pojawi się jako nowy rząd w sekwencerze.',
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
      title: 'Postaw go w rytmie',
      text: 'W nowym rzędzie (na dole sekwencera) włącz co najmniej 3 kratki, gdzie chcesz. Naciśnij spację, żeby posłuchać.',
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
      title: 'Edytor dźwięku',
      text: 'Kliknij nazwę dowolnego rzędu — pod sekwencerem pojawi się jego edytor. Pokręć dowolną gałką (przeciągnij w górę/dół), żeby zmienić brzmienie. Dwuklik na gałce przywraca wartość domyślną.',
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
      title: 'Wycisz i solo',
      text: 'Przy każdym rzędzie są przyciski M (wycisz) i S (solo — gra tylko ten dźwięk). Kliknij M albo S przy dowolnym rzędzie i posłuchaj różnicy.',
      check: ({ doc, base }) => doc.channels.some((c) => c.mute !== (channel(base, c.id)?.mute ?? false) || c.solo !== (channel(base, c.id)?.solo ?? false)),
      demo: () => (flash('.seq__grid'), run(setChannelProps('ch-hat', { mute: !channel(doc(), 'ch-hat')?.mute }))),
    },
    {
      id: 'unmute',
      target: '.seq__grid',
      title: 'Włącz z powrotem',
      text: 'Wyłącz M i S, żeby znowu grało wszystko.',
      check: ({ doc }) => doc.channels.every((c) => !c.mute && !c.solo),
      demo: () => run(...doc().channels.filter((c) => c.mute || c.solo).map((c) => setChannelProps(c.id, { mute: false, solo: false }))),
    },
    {
      id: 'pan',
      target: '.mixer',
      title: 'Panorama',
      text: 'To mikser. Mała gałka „Pan” pod nazwą przesuwa dźwięk w lewo albo w prawo. Przesuń hi-hat trochę w bok — bit zrobi się szerszy (najlepiej słychać na słuchawkach).',
      workspace: 'mix',
      panel: 'mixer',
      check: ({ doc, base }) => doc.channels.some((c) => Math.abs(c.pan - (channel(base, c.id)?.pan ?? 0)) > 0.05),
      demo: () => (flash('.mixer'), run(setChannelProps('ch-hat', { pan: 0.35 }))),
    },
    {
      id: 'eq',
      target: '.mixer',
      title: 'Barwa i ściskanie',
      text: 'Gałki Low / Mid / High zmieniają barwę (basy, środek, góra), a „Comp” wyrównuje głośność i dodaje „mocy”. Pokręć którąś z nich na dowolnym pasku.',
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
      title: 'Echo',
      text: 'Gałka „Delay” wysyła dźwięk do wspólnego echa (po prawej jest jego pasek z czasem powtórzeń). Dodaj trochę echa do clapa.',
      check: ({ doc, base }) => doc.channels.some((c) => c.mix.delay > (channel(base, c.id)?.mix.delay ?? 0) + 0.04),
      demo: () => (flash('.mixer'), run(setChannelMix('ch-clap', { delay: 0.3 }))),
    },
    {
      id: 'master',
      target: '.mixer',
      title: 'Master i miernik',
      text: 'Ostatni pasek to Master — wszystko razem. Miernik LUFS pokazuje, jak głośny jest cały bit; jeśli świeci na czerwono, ścisz najgłośniejsze dźwięki. Limiter na Masterze pilnuje, żeby nic nie trzeszczało.',
      button: 'Dalej',
      free: true,
    },
    {
      id: 'done',
      title: 'Brzmi lepiej! 🎛️',
      text: 'Umiesz dobierać dźwięki i je miksować. Następna lekcja: „Melodie i piano roll”.',
      button: 'Zakończ',
      workspace: 'compose',
    },
  ],
};

// ---------------------------------------------------------------- Melodie i piano roll

export const MELODY: Lesson = {
  id: 'melody',
  title: 'Melodie i piano roll',
  icon: '🎹',
  description: 'Rysowanie nut, tonacja i blokada skali, akordy, gotowe melodie, granie z klawiatury.',
  minutes: 8,
  practiceName: 'Lekcja — melodie (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: 'Melodie',
      text: 'Piano roll to siatka: w pionie wysokość dźwięku (klawisze pianina z lewej), w poziomie czas. Nauczysz się rysować melodie i akordy — bez znajomości nut.',
      button: 'Zaczynamy',
      workspace: 'compose',
      panel: 'browser',
    },
    {
      id: 'synth',
      target: '.browser',
      title: 'Instrument',
      text: 'Najpierw instrument. W Przeglądarce kliknij kategorię „Synth” i plus (+) przy dowolnym dźwięku (np. „Piano” albo „Bell”).',
      check: ({ doc, base }) => newMelodic(doc, base).length > 0,
      demo: () => (addSynth(), flash('.browser')),
    },
    {
      id: 'draw',
      target: '.piano',
      title: 'Narysuj melodię',
      text: 'Klikaj w siatce, żeby stawiać nuty (przeciągnij koniec nuty, żeby ją wydłużyć; prawy przycisk usuwa). Postaw co najmniej 4 nuty na różnych wysokościach.',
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
      title: 'Tonacja',
      text: 'Tonacja decyduje, które nuty do siebie pasują. Zmień ją w polu „Tonacja” — wszystkie nuty i tak będą brzmiały dobrze, bo włączona jest blokada skali (kłódka obok): program nie pozwala postawić fałszywej nuty.',
      check: ({ doc, base }) => doc.key.root !== base.key.root || doc.key.mode !== base.key.mode,
      demo: () => (flash('[data-tour="key"]'), run(setKey({ root: (doc().key.root + 2) % 12, mode: doc().key.mode }))),
    },
    {
      id: 'chord',
      target: '[data-tour="chord"]',
      title: 'Akordy jednym kliknięciem',
      text: 'W polu „Akord” wybierz „triada” i kliknij w siatce — każde kliknięcie stawia cały akord (3 nuty). Postaw dwa akordy.',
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
      title: 'Gotowa melodia',
      text: 'Nie masz pomysłu? Kliknij „Pomysły” — program zaproponuje melodie, akordy i basy pasujące do tonacji.',
      onEnter: () => p().setPiano({ chord: 'none' }),
      check: ({ dialog }) => dialog === 'ideas',
      demo: () => (flash('[data-tour="piano-ideas"]'), openIdeas('melody')),
    },
    {
      id: 'ideasUse',
      target: '.ideas',
      title: 'Wybierz i wstaw',
      text: 'Wybierz styl, posłuchaj (▶), a gdy coś Ci się spodoba — „Wstaw”. Możesz losować do skutku. Kiedy skończysz, zamknij okno.',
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
      title: 'Graj z klawiatury',
      text: 'Klawisze Z S X D C V G B H N J M grają jak pianino (dolny rząd = białe, górny = czarne), a Q 2 W 3 E… to oktawa wyżej. Spróbuj zagrać kilka dźwięków. „Ludzko” rozrzuca nuty minimalnie w czasie i sile — brzmi mniej jak robot.',
      button: 'Dalej',
      free: true,
    },
    {
      id: 'done',
      title: 'Masz melodię! 🎹',
      text: 'Umiesz rysować nuty, akordy i korzystać z gotowych pomysłów. Następna lekcja: „Układanie utworu”.',
      button: 'Zakończ',
    },
  ],
};

// ---------------------------------------------------------------- Układanie utworu

export const ARRANGE: Lesson = {
  id: 'arrange',
  title: 'Układanie utworu',
  icon: '🧩',
  description: 'Playlista, tryb Utwór, automatyzacja, pojedyncze dźwięki (producer tag) i przewijanie.',
  minutes: 7,
  practice: fromTemplate('trap-140', false),
  practiceName: 'Lekcja — układanie (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: 'Z pętli robimy utwór',
      text: 'Masz gotowy refren w dwóch wersjach (patterny „Refren” i „Refren B”), ale pustą playlistę. Ułożysz z nich cały utwór: intro, zwrotki, refreny, zakończenie.',
      button: 'Zaczynamy',
      workspace: 'arrange',
      panel: 'playlist',
    },
    {
      id: 'clips',
      target: '.playlist',
      title: 'Postaw klipy',
      text: 'W polu „Pędzel” wybierz pattern i klikaj w pustych miejscach ścieżek — każde kliknięcie stawia klip. Postaw co najmniej 4 klipy z obu patternów. Klip przesuwasz przeciągając, prawy przycisk usuwa.',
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
      title: 'Posłuchaj całości',
      text: 'Przełącz na „Utwór” obok Play i naciśnij Play — gra cała playlista od lewej do prawej.',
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
      title: 'Automatyzacja',
      text: 'Automatyzacja to zmiana w czasie, np. narastająca głośność w intro. Kliknij „+ Automatyzacja” — pod ścieżkami pojawi się linia.',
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
      title: 'Narysuj zmianę',
      text: 'Klikaj na linii automatyzacji, żeby stawiać punkty (wyżej = głośniej). Zrób np. narastanie: nisko na początku, wysoko po kilku taktach.',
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
      title: 'Pojedynczy dźwięk (producer tag)',
      text: 'Pędzel może też stawiać pojedynczy dźwięk — np. Twój producer tag, przejście albo okrzyk. „+ Dźwięk” dodaje plik z dysku; możesz też w polu „Pędzel” wybrać dowolny dźwięk z projektu (grupa „Dźwięki”) i kliknąć na ścieżce.',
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
      title: 'Przewijanie i powiększanie',
      text: 'Pod playlistą jest suwak: przeciągnij go, żeby przewinąć utwór, a końce suwaka — żeby powiększyć albo pomniejszyć. Kółko myszy z Ctrl też powiększa.',
      button: 'Dalej',
      free: true,
    },
    {
      id: 'auto',
      target: '.topbar__actions',
      title: 'Ułóż za mnie',
      text: 'W Gotowych pomysłach (F2) w zakładce „Układ utworu” jest przycisk, który sam układa intro, zwrotki, refreny i zakończenie. Warto wypróbować na własnym bicie.',
      button: 'Dalej',
    },
    {
      id: 'done',
      title: 'Masz cały utwór! 🧩',
      text: 'Umiesz układać utwór, automatyzować i wstawiać pojedyncze dźwięki. Następna lekcja: „Voice Studio”.',
      button: 'Zakończ',
    },
  ],
};

// ---------------------------------------------------------------- Voice Studio

export const VOICE: Lesson = {
  id: 'voice',
  title: 'Voice Studio — wokal i efekty',
  icon: '🎤',
  description: 'Presety wokalu, Auto-Tune, efekty (także nowe: przester, filtr, lo-fi, chorus, dubel, phaser), nagrywanie, A/B.',
  minutes: 8,
  practice: fromTemplate('trap-140'),
  practiceName: 'Lekcja — wokal (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: 'Voice Studio',
      text: 'Tu nagrywasz głos do bitu i robisz z niego brzmienie jak z radia. Załóż słuchawki (bez nich mikrofon nagra też bit z głośników). Nagrywać nie musisz — wszystkie efekty możesz poznać i bez tego.',
      button: 'Zaczynamy',
      workspace: 'vocal',
      panel: 'voice',
    },
    {
      id: 'preset',
      target: '[data-tour="voice-rack"]',
      title: 'Preset — gotowe brzmienie',
      text: 'W karcie „Rack efektów” rozwiń listę „Wybierz preset…” i wybierz dowolny, np. „Trap Tune” albo „Szeroki (dubel + chorus)”. Preset ustawia od razu wszystkie efekty.',
      check: (c) => voiceSettings(c, 'doc') !== voiceSettings(c, 'base'),
      demo: () => (flash('[data-tour="voice-rack"]'), run(setVoiceSettings((s) => VOICE_PRESETS.wide(s), 'Preset wokalu'))),
    },
    {
      id: 'tune',
      target: '[data-tour="voice-tune"]',
      title: 'Auto-Tune',
      text: 'Karta „Strojenie” to Auto-Tune: dociąga głos do nut z tonacji bitu. Wybierz gotowe strojenie z listy (od „Naturalne” po „Robot”) albo pokręć „Szybkość” — im szybciej, tym bardziej słychać efekt.',
      check: ({ doc, base }) => JSON.stringify(doc.voice?.settings.tune) !== JSON.stringify(base.voice?.settings.tune),
      demo: () => (flash('[data-tour="voice-tune"]'), run(setVoiceSettings((s) => ({ ...s, tune: { ...s.tune, ...TUNE_PRESETS.hard } }), 'Strojenie'))),
    },
    {
      id: 'creative',
      target: '[data-tour="voice-rack"]',
      title: 'Efekty kreatywne',
      text: 'W racku są też efekty oznaczone „kreatywny”: Przester, Filtr (telefon, megafon, spod wody), Lo-fi, Chorus, Dubel i Phaser. Włącz przełącznikiem dowolny z nich — pojawią się jego gałki.',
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
      title: 'Kolejność ma znaczenie',
      text: 'Efekty działają z góry na dół. Strzałkami ↑ ↓ zmień kolejność któregoś efektu — np. przester przed EQ brzmi inaczej niż po nim.',
      check: ({ doc, base }) => JSON.stringify(doc.voice?.settings.order) !== JSON.stringify(base.voice?.settings.order),
      demo: () =>
        run(
          setVoiceSettings((s) => {
            const o = [...s.order];
            [o[0], o[1]] = [o[1]!, o[0]!];
            return { ...s, order: o };
          }, 'Kolejność efektów'),
        ),
    },
    {
      id: 'record',
      target: '.voice__bar--transport',
      title: 'Nagraj kilka słów',
      text: 'Kliknij „Włącz mikrofon”, a potem czerwony ● — nagrywasz razem z bitem; ■ kończy. Na fali możesz ciąć (S), przycinać krawędzie i wyciszać początek/koniec. Bez mikrofonu kliknij „Dalej bez nagrywania”.',
      button: 'Dalej bez nagrywania',
      check: ({ doc, base }) => (doc.voice?.clips.length ?? 0) > (base.voice?.clips.length ?? 0),
    },
    {
      id: 'ab',
      target: '.voice__bar--transport',
      title: 'Porównaj A/B',
      text: 'Przycisk A/B przełącza między surowym głosem a głosem z efektami — tak sprawdzisz, czy obróbka naprawdę pomaga. Kliknij A/B.',
      check: ({ doc, base }) => (doc.voice?.settings.bypass ?? false) !== (base.voice?.settings.bypass ?? false),
      demo: () => run(setVoiceSettings((s) => ({ ...s, bypass: !s.bypass }), 'A/B')),
    },
    {
      id: 'output',
      target: '[data-tour="voice-output"]',
      title: 'Wyjście i eksport',
      text: 'W „Wyjściu” ustawisz głośność wokalu względem bitu i zapiszesz sam wokal albo wokal razem z bitem (WAV lub OGG). Pamiętaj, żeby wyłączyć A/B przed eksportem!',
      button: 'Dalej',
      onEnter: () => {
        if (doc().voice?.settings.bypass) run(setVoiceSettings((s) => ({ ...s, bypass: false }), 'A/B'));
      },
    },
    {
      id: 'done',
      title: 'Brzmisz jak gwiazda! 🎤',
      text: 'Znasz presety, Auto-Tune i wszystkie efekty. Pobaw się presetami „Megafon”, „Kaseta” czy „Psychodela” na własnym nagraniu.',
      button: 'Zakończ',
    },
  ],
};

// ---------------------------------------------------------------- Wygląd i skróty

export const LOOK: Lesson = {
  id: 'look',
  title: 'Wygląd i skróty',
  icon: '🎨',
  description: 'Palety kolorów, losowy wygląd, animacje, czcionka, ruchome tło, rozmiary i własne skróty.',
  minutes: 5,
  practice: 'none',
  steps: [
    {
      id: 'intro',
      title: 'Zrób program po swojemu',
      text: 'Wszystko, co tu zmienisz, zapisuje się jako Twój własny motyw — fabryczne zostają nietknięte, a każdą dużą zmianę można cofnąć. Ta lekcja działa na Twoim bieżącym projekcie (nic w nim nie zmienia).',
      button: 'Zaczynamy',
    },
    {
      id: 'open',
      target: '[data-tour="settings"]',
      title: 'Otwórz ustawienia',
      text: 'Kliknij „Ustawienia” w prawym górnym rogu.',
      check: ({ drawer }) => drawer,
      demo: () => (flash('[data-tour="settings"]'), dialogs().toggleDrawer(true, 'theme')),
    },
    {
      id: 'palette',
      target: '[data-tour="theme-quick"]',
      title: 'Gotowe palety',
      text: 'Kliknij dowolną paletę, np. „Ocean” albo „Neon” — zmieni akcent, tła i kolory dźwięków naraz.',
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
      title: 'Losuj',
      text: '„🎲 Losuj wygląd” daje losowe, zawsze czytelne kolory. Kliknij kilka razy. Jeśli coś Ci się nie spodoba — „Cofnij” przywraca poprzedni wygląd.',
      check: ({ theme, baseTheme }) => accent(theme) !== accent(baseTheme),
      demo: () => randomTheme('losowanie'),
    },
    {
      id: 'anim',
      target: '[data-tour="theme-motion"]',
      title: 'Animacje',
      text: 'Wybierz ilość animacji: „Żywe” = podskakujące kratki, pulsujący przycisk Graj i unoszące się karty. „Wyłączone” — gdy wolisz spokój. Suwak „Tempo” je przyspiesza lub zwalnia, a „Poświata” rozświetla włączone kratki.',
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
      title: 'Tło i przezroczystość',
      text: 'W „Wyglądzie” wybierz tło „Zorza (ruchoma)” i zmniejsz „Krycie paneli” — panele zaczną prześwitywać i zobaczysz płynące kolory.',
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
      title: 'Czcionka i kratki',
      text: 'Zmień czcionkę (np. „Bahnschrift” albo zabawny „Comic Sans”) albo kształt kratek sekwencera (kwadraty, zaokrąglone, kółka).',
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
      title: 'Rozmiary',
      text: 'Suwaki „Rozmiary” powiększają tekst, przyciski i kratki (przydatne na dużym monitorze) albo zagęszczają wszystko na małym laptopie. Przesuń któryś. Dwuklik na suwaku wraca do 100%.',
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
      title: 'Własne skróty',
      text: 'Przejdź na zakładkę „Skróty” u góry ustawień. Kliknij dowolny skrót i naciśnij nowe klawisze — tak ustawisz program pod siebie.',
      check: ({ drawerTab }) => drawerTab === 'keys',
      demo: () => dialogs().setDrawerTab('keys'),
    },
    {
      id: 'done',
      title: 'Program jest Twój! 🎨',
      text: 'Wszystko zapisuje się samo. „↺ Przywróć fabryczny” w ustawieniach zawsze wraca do początku (też z możliwością cofnięcia).',
      button: 'Zakończ',
      onEnter: () => dialogs().setDrawerTab('theme'),
    },
  ],
};

// ---------------------------------------------------------------- Moje bity i pliki

export const FILES: Lesson = {
  id: 'files',
  title: 'Moje bity, zapis i eksport',
  icon: '💾',
  description: 'Nazywanie bitu, biblioteka „Moje bity”, szablony, eksport do WAV i import.',
  minutes: 5,
  practice: fromTemplate('boombap-90'),
  practiceName: 'Lekcja — pliki (ćwiczenie)',
  steps: [
    {
      id: 'intro',
      title: 'Twoje bity',
      text: 'Pokażę, jak nazywać i znajdować bity, zaczynać od szablonu i zapisywać muzykę do pliku. Projekt zapisuje się sam — nie musisz się bać, że coś zginie.',
      button: 'Zaczynamy',
      workspace: 'compose',
    },
    {
      id: 'save',
      target: '.filemenu',
      title: 'Nadaj nazwę',
      text: 'Naciśnij Ctrl+S (albo Plik → Zapisz jako…). Program zapyta o nazwę bitu.',
      check: ({ dialog }) => dialog === 'saveAs',
      demo: () => (flash('.filemenu'), dialogs().show('saveAs')),
    },
    {
      id: 'saveDone',
      target: '.modal__box',
      title: 'Wpisz nazwę',
      text: 'Wpisz dowolną nazwę i kliknij „Zapisz” (albo „Anuluj”, jeśli tylko oglądasz). Nazwę zmienisz też później, klikając ją w menu Plik.',
      check: ({ dialog }) => dialog === null,
      demo: () => dialogs().show(null),
    },
    {
      id: 'library',
      target: '.filemenu',
      title: 'Moje bity',
      text: 'Wszystkie Twoje bity są w panelu „Moje bity”. Otwórz go: Plik → „Moje bity (otwórz)…”.',
      check: ({ shownPanels }) => shownPanels.includes('beats'),
      demo: () => p().showPanel('beats'),
    },
    {
      id: 'libraryUse',
      target: '.beats',
      title: 'Biblioteka',
      text: 'Tu możesz posłuchać bitu bez otwierania (▶), wyszukać po nazwie, zmienić nazwę, zrobić kopię albo usunąć — usunięte trafiają do „Ostatnio usunięte”, skąd można je przywrócić.',
      button: 'Dalej',
      free: true,
    },
    {
      id: 'new',
      target: '.filemenu',
      title: 'Nowy z szablonu',
      text: 'Plik → „Nowy…” pokazuje ponad 20 gotowych bitów (trap, drill, boom bap, lo-fi…), które możesz posłuchać i od razu przerobić. Otwórz to okno.',
      check: ({ dialog }) => dialog === 'new',
      demo: () => dialogs().show('new'),
    },
    {
      id: 'export',
      target: '.filemenu',
      title: 'Eksport do WAV',
      text: 'Zamknij okno szablonów (Anuluj). Gotowy bit zapiszesz do pliku: Plik → „Eksport WAV…” (Ctrl+E) → „Eksportuj”. Taki plik wyślesz każdemu albo wrzucisz do internetu.',
      onEnter: () => dialogs().show(null),
      check: ({ exported }) => exported,
      demo: () => exportForMe(),
    },
    {
      id: 'import',
      target: '.filemenu',
      title: 'Import',
      text: '„Importuj bit” otwiera pliki MIDI i projekty FL Studio, a w Przeglądarce „Importuj audio…” dodaje Twoje sample. Twoje projekty są w Dokumentach, w folderze „Słuchaj Bażancie” — gdy wyślesz komuś program, nie dostanie Twoich bitów.',
      button: 'Dalej',
    },
    {
      id: 'done',
      title: 'Gotowe! 💾',
      text: 'Wiesz, gdzie są Twoje bity i jak je zapisać do pliku. To była ostatnia lekcja — powodzenia z bitami!',
      button: 'Zakończ',
    },
  ],
};

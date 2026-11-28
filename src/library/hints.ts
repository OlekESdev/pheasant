import type { PanelId } from '../project/store';
import type { Channel, ProjectDoc } from '../project/types';
import { t } from '../locale/lang';
import { pl } from '../locale/pl';

// Podpowiedzi przy pracy: w każdym panelu krótka wskazówka „co teraz zrobić”, dobrana do stanu bitu.
// Czysta funkcja (testowana) — interfejs tylko ją wyświetla i pamięta, co już odhaczono.

export interface Hint {
  id: string;
  text: string;
}

export interface HintState {
  doc: ProjectDoc;
  playing: boolean;
  playMode: 'pattern' | 'song';
  selectedChannelId: string | null;
}

type Rule = { id: string; when: (s: HintState) => boolean; text: string };

const active = (d: ProjectDoc) => d.patterns.find((p) => p.id === d.activePatternId) ?? d.patterns[0]!;
const steps = (d: ProjectDoc, ch: Channel) => (active(d).steps[ch.id] ?? []).slice(0, active(d).length).filter((v) => v > 0).length;
const byKind = (d: ProjectDoc, kinds: string[]) => d.channels.filter((c) => kinds.includes(c.kind) || kinds.some((k) => c.name.toLowerCase().includes(k)));
const drumSteps = (d: ProjectDoc, kinds: string[]) => byKind(d, kinds).reduce((a, c) => a + steps(d, c), 0);
const notes = (d: ProjectDoc, id: string) => d.patterns.reduce((a, p) => a + (p.notes[id]?.length ?? 0), 0);
const tonal = (c: Channel) => c.kind === 'bass808' || c.kind === 'synth' || c.kind === 'sampler';
const anyNotes = (d: ProjectDoc) => d.channels.some((c) => tonal(c) && notes(d, c.id) > 0);
const selected = (s: HintState) => s.doc.channels.find((c) => c.id === s.selectedChannelId);

const RULES: Record<string, Rule[]> = {
  sequencer: [
    { id: 'seq-empty', when: (s) => drumSteps(s.doc, ['kick', 'snare', 'clap', 'hat', 'perc']) === 0, text: t('Kliknij kratki w rzędzie Kick, np. 1. i 9. — to uderzenia stopy. Przytrzymaj przycisk i przeciągnij, żeby włączyć kilka naraz.', 'Click steps in the Kick row, e.g. 1 and 9 — those are the kick hits. Hold the button and drag to turn on several at once.') },
    { id: 'seq-snare', when: (s) => drumSteps(s.doc, ['kick']) > 0 && drumSteps(s.doc, ['snare', 'clap']) === 0, text: t('Dodaj clap albo snare na 5. i 13. kratce — to „dwa” i „cztery”, na które kiwa się głowa.', 'Add a clap or snare on steps 5 and 13 — that’s the “two” and “four” your head nods to.') },
    { id: 'seq-hat', when: (s) => drumSteps(s.doc, ['hat']) < 4 && drumSteps(s.doc, ['kick', 'snare', 'clap']) > 0, text: t('Hi-hat trzyma tempo: włącz co drugą kratkę w rzędzie Hi-hat.', 'The hi-hat keeps time: turn on every other step in the Hi-hat row.') },
    { id: 'seq-play', when: (s) => !s.playing && drumSteps(s.doc, ['kick', 'snare', 'clap', 'hat']) >= 3, text: t('Naciśnij spację, żeby posłuchać. Kratki możesz klikać w trakcie grania.', 'Press space to listen. You can click steps while it plays.') },
    { id: 'seq-808', when: (s) => !anyNotes(s.doc) && s.doc.channels.some(tonal), text: t('Perkusja jest! Teraz bas: kliknij dwa razy nazwę „808” (albo innego dźwięku z ♫) i narysuj nuty w piano roll.', 'Drums are done! Now the bass: double-click the name “808” (or another sound with ♫) and draw notes in the piano roll.') },
    { id: 'seq-mute', when: () => true, text: t('M wycisza dźwięk, S gra tylko ten jeden. Kliknięcie nazwy pokazuje pod spodem gałki do zmiany brzmienia.', 'M mutes a sound, S plays only that one. Clicking a name shows knobs below for changing its sound.') },
    { id: 'seq-copy', when: (s) => s.doc.patterns.length === 1 && drumSteps(s.doc, ['kick', 'snare', 'clap', 'hat']) >= 8, text: t('Masz pętlę? Kliknij „Kopia” u góry i zmień kilka kratek — powstanie druga część utworu (np. refren).', 'Got a loop? Click “Copy” at the top and change a few steps — that makes a second part of the song (e.g. the chorus).') },
    { id: 'layout', when: () => true, text: pl.dock.tip },
    { id: 'seq-ideas', when: () => true, text: t('Brak pomysłu na rytm? „✨ Gotowe” (albo F2) wstawi gotowy groove — trap, drill, boom bap…', 'No rhythm idea? “✨ Ideas” (or F2) inserts a ready-made groove — trap, drill, boom bap…') },
  ],
  pianoRoll: [
    { id: 'piano-pick', when: (s) => !selected(s) || !tonal(selected(s)!), text: t('Wybierz u góry (pole z kolorową kropką) dźwięk, który gra nuty — np. 808 albo synth.', 'At the top (the field with the coloured dot) pick a sound that plays notes — e.g. 808 or synth.') },
    { id: 'piano-empty', when: (s) => !!selected(s) && notes(s.doc, s.selectedChannelId!) === 0, text: t('Kliknij w siatce, żeby postawić nutę (prawy przycisk usuwa). Blokada skali pilnuje, żeby nic nie fałszowało.', 'Click in the grid to place a note (right-click deletes). Scale lock makes sure nothing sounds off-key.') },
    { id: 'piano-more', when: (s) => !!selected(s) && notes(s.doc, s.selectedChannelId!) > 0 && notes(s.doc, s.selectedChannelId!) < 4, text: t('Postaw jeszcze kilka nut na różnych wysokościach. Przeciągnij koniec nuty, żeby ją wydłużyć.', 'Place a few more notes at different pitches. Drag the end of a note to lengthen it.') },
    { id: 'piano-glide', when: (s) => selected(s)?.kind === 'bass808' && notes(s.doc, s.selectedChannelId!) >= 3 && !s.doc.patterns.some((p) => (p.notes[s.selectedChannelId!] ?? []).some((n) => n.slide)), text: t('Narzędzie „Glide”: kliknij nutę, a 808 płynnie do niej zjedzie — znak rozpoznawczy trapu.', 'The “Glide” tool: click a note and the 808 slides smoothly into it — a trap trademark.') },
    { id: 'piano-chords', when: (s) => selected(s)?.kind === 'synth', text: t('W polu „Akord” wybierz „triada” — jedno kliknięcie postawi cały akord.', 'In the “Chord” field choose “triad” — one click places a whole chord.') },
    { id: 'piano-ideas', when: () => true, text: t('„✨ Gotowe” zaproponuje melodię, akordy albo bas pasujące do tonacji — możesz losować do skutku.', '“✨ Ideas” suggests a melody, chords or bass that fit the key — keep rolling until you like one.') },
    { id: 'piano-keys', when: () => true, text: t('Klawisze Z S X D C… grają wybranym dźwiękiem jak pianino — dobre do szukania melodii na słuch.', 'The keys Z S X D C… play the chosen sound like a piano — good for finding a melody by ear.') },
  ],
  playlist: [
    { id: 'pl-empty', when: (s) => s.doc.arrangement.clips.length === 0, text: t('Wybierz pattern w „Pędzlu” i klikaj na ścieżkach, żeby ułożyć utwór. Albo F2 → „Układ utworu” ułoży wszystko za Ciebie.', 'Pick a pattern in the “Brush” and click on the tracks to build the song. Or F2 → “Whole song” arranges everything for you.') },
    { id: 'pl-song', when: (s) => s.doc.arrangement.clips.length > 0 && s.playMode === 'pattern', text: t('Przełącz „Pattern / Utwór” obok Play na „Utwór”, żeby słuchać całej playlisty.', 'Switch “Pattern / Song” next to Play to “Song” to hear the whole playlist.') },
    { id: 'pl-variety', when: (s) => s.doc.arrangement.clips.length >= 3 && new Set(s.doc.arrangement.clips.map((c) => c.patternId)).size < 2, text: t('Cały czas gra ten sam pattern — zrób wariant (Kopia w sekwencerze) i przeplataj je, żeby utwór się rozwijał.', 'The same pattern plays all the time — make a variation (Copy in the sequencer) and alternate them so the song develops.') },
    { id: 'pl-auto', when: (s) => s.doc.arrangement.clips.length >= 4 && s.doc.arrangement.lanes.length === 0, text: t('„+ Automatyzacja” rysuje zmiany w czasie — np. narastanie głośności w intro albo wyciszenie na końcu.', '“+ Automation” draws changes over time — e.g. a volume rise in the intro or a fade-out at the end.') },
    { id: 'pl-tag', when: (s) => s.doc.arrangement.clips.length >= 2 && !s.doc.arrangement.clips.some((c) => c.channelId), text: t('„+ Dźwięk” wstawi pojedynczy dźwięk w dowolne miejsce — np. Twój producer tag na początku.', '“+ Sound” places a single sound anywhere — e.g. your producer tag at the start.') },
    { id: 'layout-pl', when: () => true, text: pl.dock.tip },
    { id: 'pl-scroll', when: () => true, text: t('Suwak pod playlistą przewija utwór, a jego końce powiększają widok. Ctrl + kółko też przybliża.', 'The slider under the playlist scrolls the song, and its ends zoom the view. Ctrl + wheel zooms too.') },
  ],
  mixer: [
    { id: 'mix-volume', when: () => true, text: t('Zacznij od głośności: ścisz suwakiem to, co za głośne — zwykle hi-haty i melodia o kilka dB w dół.', 'Start with volume: pull down whatever is too loud — usually hi-hats and melody a few dB down.') },
    { id: 'mix-pan', when: (s) => s.doc.channels.length >= 3 && s.doc.channels.every((c) => Math.abs(c.pan) < 0.05), text: t('Gałka „Pan” rozsuwa dźwięki w lewo i prawo — przesuń hi-hat i przeszkadzajki w bok, bit zrobi się szerszy.', 'The “Pan” knob spreads sounds left and right — move hi-hats and percussion to the side and the beat gets wider.') },
    { id: 'mix-reverb', when: (s) => s.doc.channels.every((c) => c.mix.reverb < 0.05), text: t('Dodaj trochę „Reverb” na pasku melodii albo clapa — doda przestrzeni.', 'Add a little “Reverb” on the melody or clap strip — it adds space.') },
    { id: 'mix-loud', when: () => true, text: t('Miernik na Masterze nie powinien świecić na czerwono. Jeśli świeci — ścisz najgłośniejsze dźwięki, a nie Master.', 'The Master meter shouldn’t light up red. If it does, turn down the loudest sounds, not the Master.') },
  ],
  browser: [
    { id: 'br-listen', when: () => true, text: t('Kliknij nazwę dźwięku, żeby go posłuchać. Plus (+) dodaje go do bitu jako nowy rząd.', 'Click a sound’s name to hear it. Plus (+) adds it to the beat as a new row.') },
    { id: 'br-filter', when: () => true, text: t('Wpisz w wyszukiwarkę gatunek albo charakter, np. „drill”, „lo-fi”, „ciemny” — lista się zawęzi.', 'Type a genre or character in the search box, e.g. “drill”, “lo-fi”, “dark” — the list narrows down.') },
    { id: 'br-import', when: () => true, text: t('„Importuj audio…” dodaje Twoje sample. Dłuższe nagranie program sam potnie na kawałki.', '“Import audio…” adds your own samples. The app slices longer recordings into pieces by itself.') },
  ],
  voice: [
    { id: 'v-rec', when: (s) => (s.doc.voice?.takes.length ?? 0) === 0, text: t('Załóż słuchawki, kliknij „Włącz mikrofon”, a potem czerwony ● — nagrywasz razem z bitem.', 'Put on headphones, click “Turn on microphone”, then the red ● — you record along with the beat.') },
    { id: 'v-preset', when: () => true, text: t('W „Racku efektów” wybierz preset — np. „Trap Tune”, „Szeroki” albo „Megafon”. Ustawi wszystkie efekty naraz.', 'In the “Effects rack” choose a preset — e.g. “Trap Tune”, “Wide” or “Megaphone”. It sets all effects at once.') },
    { id: 'v-creative', when: (s) => !(['sat', 'filter', 'lofi', 'chorus', 'double', 'phaser'] as const).some((k) => s.doc.voice?.settings[k]?.on), text: t('Spróbuj efektów kreatywnych w racku: Filtr „Telefon”, Przester, Dubel, Phaser…', 'Try the creative effects in the rack: “Phone” filter, Distortion, Double, Phaser…') },
    { id: 'v-ab', when: (s) => (s.doc.voice?.takes.length ?? 0) > 0, text: t('A/B przełącza między surowym głosem a głosem z efektami — sprawdź, czy obróbka pomaga.', 'A/B switches between the raw voice and the processed one — check that the processing helps.') },
    { id: 'v-edit', when: (s) => (s.doc.voice?.takes.length ?? 0) > 0, text: t('Na fali: S tnie w miejscu kursora, krawędzie przycinają, kropki u góry robią wyciszenia.', 'On the waveform: S cuts at the cursor, edges trim, the dots at the top make fades.') },
  ],
};

/** Pierwsza pasująca, jeszcze nieodhaczona podpowiedź dla panelu. */
export function panelHint(panel: PanelId | string, s: HintState, seen: ReadonlySet<string>): Hint | null {
  for (const r of RULES[panel] ?? []) {
    if (seen.has(r.id)) continue;
    if (r.when(s)) return { id: r.id, text: r.text };
  }
  return null;
}

export const HINT_PANELS = Object.keys(RULES);

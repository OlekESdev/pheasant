import type { PanelId } from '../project/store';
import type { Channel, ProjectDoc } from '../project/types';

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
    { id: 'seq-empty', when: (s) => drumSteps(s.doc, ['kick', 'snare', 'clap', 'hat', 'perc']) === 0, text: 'Kliknij kratki w rzędzie Kick, np. 1. i 9. — to uderzenia stopy. Przytrzymaj przycisk i przeciągnij, żeby włączyć kilka naraz.' },
    { id: 'seq-snare', when: (s) => drumSteps(s.doc, ['kick']) > 0 && drumSteps(s.doc, ['snare', 'clap']) === 0, text: 'Dodaj clap albo snare na 5. i 13. kratce — to „dwa” i „cztery”, na które kiwa się głowa.' },
    { id: 'seq-hat', when: (s) => drumSteps(s.doc, ['hat']) < 4 && drumSteps(s.doc, ['kick', 'snare', 'clap']) > 0, text: 'Hi-hat trzyma tempo: włącz co drugą kratkę w rzędzie Hi-hat.' },
    { id: 'seq-play', when: (s) => !s.playing && drumSteps(s.doc, ['kick', 'snare', 'clap', 'hat']) >= 3, text: 'Naciśnij spację, żeby posłuchać. Kratki możesz klikać w trakcie grania.' },
    { id: 'seq-808', when: (s) => !anyNotes(s.doc) && s.doc.channels.some(tonal), text: 'Perkusja jest! Teraz bas: kliknij dwa razy nazwę „808” (albo innego dźwięku z ♫) i narysuj nuty w piano roll.' },
    { id: 'seq-mute', when: () => true, text: 'M wycisza dźwięk, S gra tylko ten jeden. Kliknięcie nazwy pokazuje pod spodem gałki do zmiany brzmienia.' },
    { id: 'seq-copy', when: (s) => s.doc.patterns.length === 1 && drumSteps(s.doc, ['kick', 'snare', 'clap', 'hat']) >= 8, text: 'Masz pętlę? Kliknij „Kopia” u góry i zmień kilka kratek — powstanie druga część utworu (np. refren).' },
    { id: 'seq-ideas', when: () => true, text: 'Brak pomysłu na rytm? „✨ Gotowe” (albo F2) wstawi gotowy groove — trap, drill, boom bap…' },
  ],
  pianoRoll: [
    { id: 'piano-pick', when: (s) => !selected(s) || !tonal(selected(s)!), text: 'Wybierz u góry (pole z kolorową kropką) dźwięk, który gra nuty — np. 808 albo synth.' },
    { id: 'piano-empty', when: (s) => !!selected(s) && notes(s.doc, s.selectedChannelId!) === 0, text: 'Kliknij w siatce, żeby postawić nutę (prawy przycisk usuwa). Blokada skali pilnuje, żeby nic nie fałszowało.' },
    { id: 'piano-more', when: (s) => !!selected(s) && notes(s.doc, s.selectedChannelId!) > 0 && notes(s.doc, s.selectedChannelId!) < 4, text: 'Postaw jeszcze kilka nut na różnych wysokościach. Przeciągnij koniec nuty, żeby ją wydłużyć.' },
    { id: 'piano-glide', when: (s) => selected(s)?.kind === 'bass808' && notes(s.doc, s.selectedChannelId!) >= 3 && !s.doc.patterns.some((p) => (p.notes[s.selectedChannelId!] ?? []).some((n) => n.slide)), text: 'Narzędzie „Glide”: kliknij nutę, a 808 płynnie do niej zjedzie — znak rozpoznawczy trapu.' },
    { id: 'piano-chords', when: (s) => selected(s)?.kind === 'synth', text: 'W polu „Akord” wybierz „triada” — jedno kliknięcie postawi cały akord.' },
    { id: 'piano-ideas', when: () => true, text: '„✨ Gotowe” zaproponuje melodię, akordy albo bas pasujące do tonacji — możesz losować do skutku.' },
    { id: 'piano-keys', when: () => true, text: 'Klawisze Z S X D C… grają wybranym dźwiękiem jak pianino — dobre do szukania melodii na słuch.' },
  ],
  playlist: [
    { id: 'pl-empty', when: (s) => s.doc.arrangement.clips.length === 0, text: 'Wybierz pattern w „Pędzlu” i klikaj na ścieżkach, żeby ułożyć utwór. Albo F2 → „Układ utworu” ułoży wszystko za Ciebie.' },
    { id: 'pl-song', when: (s) => s.doc.arrangement.clips.length > 0 && s.playMode === 'pattern', text: 'Przełącz „Pattern / Utwór” obok Play na „Utwór”, żeby słuchać całej playlisty.' },
    { id: 'pl-variety', when: (s) => s.doc.arrangement.clips.length >= 3 && new Set(s.doc.arrangement.clips.map((c) => c.patternId)).size < 2, text: 'Cały czas gra ten sam pattern — zrób wariant (Kopia w sekwencerze) i przeplataj je, żeby utwór się rozwijał.' },
    { id: 'pl-auto', when: (s) => s.doc.arrangement.clips.length >= 4 && s.doc.arrangement.lanes.length === 0, text: '„+ Automatyzacja” rysuje zmiany w czasie — np. narastanie głośności w intro albo wyciszenie na końcu.' },
    { id: 'pl-tag', when: (s) => s.doc.arrangement.clips.length >= 2 && !s.doc.arrangement.clips.some((c) => c.channelId), text: '„+ Dźwięk” wstawi pojedynczy dźwięk w dowolne miejsce — np. Twój producer tag na początku.' },
    { id: 'pl-scroll', when: () => true, text: 'Suwak pod playlistą przewija utwór, a jego końce powiększają widok. Ctrl + kółko też przybliża.' },
  ],
  mixer: [
    { id: 'mix-volume', when: () => true, text: 'Zacznij od głośności: ścisz suwakiem to, co za głośne — zwykle hi-haty i melodia o kilka dB w dół.' },
    { id: 'mix-pan', when: (s) => s.doc.channels.length >= 3 && s.doc.channels.every((c) => Math.abs(c.pan) < 0.05), text: 'Gałka „Pan” rozsuwa dźwięki w lewo i prawo — przesuń hi-hat i przeszkadzajki w bok, bit zrobi się szerszy.' },
    { id: 'mix-reverb', when: (s) => s.doc.channels.every((c) => c.mix.reverb < 0.05), text: 'Dodaj trochę „Reverb” na pasku melodii albo clapa — doda przestrzeni.' },
    { id: 'mix-loud', when: () => true, text: 'Miernik na Masterze nie powinien świecić na czerwono. Jeśli świeci — ścisz najgłośniejsze dźwięki, a nie Master.' },
  ],
  browser: [
    { id: 'br-listen', when: () => true, text: 'Kliknij nazwę dźwięku, żeby go posłuchać. Plus (+) dodaje go do bitu jako nowy rząd.' },
    { id: 'br-filter', when: () => true, text: 'Wpisz w wyszukiwarkę gatunek albo charakter, np. „drill”, „lo-fi”, „ciemny” — lista się zawęzi.' },
    { id: 'br-import', when: () => true, text: '„Importuj audio…” dodaje Twoje sample. Dłuższe nagranie program sam potnie na kawałki.' },
  ],
  voice: [
    { id: 'v-rec', when: (s) => (s.doc.voice?.takes.length ?? 0) === 0, text: 'Załóż słuchawki, kliknij „Włącz mikrofon”, a potem czerwony ● — nagrywasz razem z bitem.' },
    { id: 'v-preset', when: () => true, text: 'W „Racku efektów” wybierz preset — np. „Trap Tune”, „Szeroki” albo „Megafon”. Ustawi wszystkie efekty naraz.' },
    { id: 'v-creative', when: (s) => !(['sat', 'filter', 'lofi', 'chorus', 'double', 'phaser'] as const).some((k) => s.doc.voice?.settings[k]?.on), text: 'Spróbuj efektów kreatywnych w racku: Filtr „Telefon”, Przester, Dubel, Phaser…' },
    { id: 'v-ab', when: (s) => (s.doc.voice?.takes.length ?? 0) > 0, text: 'A/B przełącza między surowym głosem a głosem z efektami — sprawdź, czy obróbka pomaga.' },
    { id: 'v-edit', when: (s) => (s.doc.voice?.takes.length ?? 0) > 0, text: 'Na fali: S tnie w miejscu kursora, krawędzie przycinają, kropki u góry robią wyciszenia.' },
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

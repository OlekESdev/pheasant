# PROGRESS

Dziennik pracy dla kolejnych sesji. Czytaj na początku każdego czatu.

## Stan

- **Aktualny etap:** 1 (szkielet i bezpieczeństwo) — UKOŃCZONY 2026-11-23. Claude sam uruchomił `install.bat` i `start.bat` na komputerze użytkownika: oba raporty CZYSTE (0 podatności, podpisy OK, licencje OK), okno działa, „Reset widoku” działa.
- **Etap 2 (dźwięk i perkusja): ZBUDOWANY 2026-11-24**, sprawdzony w workspace (92 testy, 5 min odtwarzania w Electronie bez spóźnień). Na komputerze użytkownika: 5 min gry startowego bitu, 0 spóźnionych uderzeń, opóźnienie 10 ms. Czeka na odsłuch i OK użytkownika.
- Etap 2 zaakceptowany przez użytkownika („ok”, 2026-11-24).
- Etap 3 zaakceptowany („dalej”, 2026-11-24).
- **Etap 4 (mikser): ZBUDOWANY 2026-11-24**, 156 testów. W Electronie: domyślny bit ok. −13 LUFS bez przesterów; przy wszystkich faderach +14 dB master zatrzymuje się na −1,00 dBFS. Czeka na test i OK użytkownika.
- Etap 4 zaakceptowany („dalej”, 2026-11-24).
- **Etap 5 (playlista, automatyzacja, eksport, pliki projektów): ZBUDOWANY 2026-11-24**, 197 testów. W Electronie: głośność na żywo vs eksport różni się o 0,1 LU (utwór −14,99 vs −15,10; pattern −12,89 vs −12,97). Czeka na test i OK użytkownika.
- Etap 5 zaakceptowany („dalej”, 2026-11-24).
- **Etap 6 (motywy i układ): ZBUDOWANY 2026-11-24**, 216 testów. W Electronie: zmiana suwaka/koloru widoczna od razu i zapisana do pliku; ręczna zmiana pliku motywu wczytuje się sama (hot reload). Czeka na test i OK użytkownika.
- Glass przerobiony na styl Liquid Glass (iOS) na prośbę użytkownika (zrzut z iPhone’a): jasne mleczne szkło, blur 30 px + saturate 180%, białe krawędzie (`semantic.glass.*`), pigułki, zielono-złota tapeta z 4 kolorów (`primitive.color.backdrop-1..3/base`). Canvasy czyszczą się co klatkę (`clearRect`), bo półprzezroczyste kolory się nakładały.
- Użytkownik: „na razie nie sprawdzam… rób kolejny etap” — etap 6 nie był jeszcze testowany przez użytkownika.
- **Etap 7 (samouczek): ZBUDOWANY 2026-11-24**, 220 testów. W Electronie: propozycja lekcji przy pierwszym starcie, przejście kroków, przerwanie (powrót do projektu użytkownika) i wznowienie od tego samego kroku, dymki słowniczka, słowniczek F1. Czeka na test i OK użytkownika.
- Etap 7 zaakceptowany („dalej”, 2026-11-25).
- **Etap 8 (pełna biblioteka): ZBUDOWANY 2026-11-25**, 228 testów. W Electronie: 410 dźwięków, wyszukiwanie po tagu/po polsku natychmiastowe (test: < 20 ms na zapytanie), filtry gatunek + charakter, import CC0 z rejestrem (SHA-256, autor, źródło, data), duplikaty pomijane, uszkodzone pliki odrzucane. Czeka na test i OK użytkownika. **To ostatni etap v0.1.**
- Użytkownik zapytał o „import pliku bitu, żeby otworzył się cały bit” → wyjaśniłem, że rozdzielenia gotowego MP3/WAV na ścieżki i nuty nie da się zrobić bez modeli AI (zakazane zależności); poprosił „wszystko dorób od razu”. **Zrobione 2026-11-25** (246 testów): import MIDI, import FL Studio (.flp, częściowy), wykrywanie tempa i cięcie nagrań na takty, szablony startowe (9), kosz projektu.
- **Po v0.1 (z master-planu):** eksport MP3, rozciąganie pętli w czasie, kontroler MIDI, nagrywanie wokalu.
- **Folder projektu:** `C:\Users\olesl\Documents\beat-maker` (lokalne Documents, NIE „Dokumenty” z OneDrive, które Eksplorator pokazuje w panelu bocznym).
- **Użytkownik chce, żeby Claude robił wszystko sam** (instalacja, uruchamianie, testy przez sterowanie komputerem).

## Etap 1: co jest zrobione (2026-11-23)

- Electron 45.4.1 + TypeScript 7 (strict) + React 19 + Vite 8 + Zustand 5 + dockview 8.9 (wersja vanilla, React montowany w panelach) + driver.js + Vitest 5. Wersje przypięte, `package-lock.json`, blokada skryptów przez `npm_config_ignore_scripts` w `install.bat` (zapis `.npmrc` przez mostek jest zablokowany, a plik tworzony przez .bat nie powstawał).
- `@vitejs/plugin-react` niepotrzebny: Vite 8 (oxc) sam kompiluje JSX według `tsconfig.json`.
- Bezpieczeństwo: `electron/security.ts` (czysta funkcja `isAllowedUrl` + ustawienia okna, testowane), `electron/main.ts` (enableSandbox, blokada sieci w `onBeforeRequest`, zakaz nawigacji i nowych okien, odrzucanie uprawnień, brak menu, jedna instancja), CSP w `index.html`, preload z minimalnym API (`apiVersion`, `platform`; dostęp do plików dojdzie później).
- Tokeny: `src/theme/` — 3 warstwy (primitive → `--p-*`, semantic → `--s-*`, component → `--c-*`), odwołania `{warstwa.ścieżka}` zamieniane na `var()`, walidacja brakujących odwołań i pętli, `token()` dla canvas, `--s-motion-scale` + `prefers-reduced-motion`. Motyw `graphite.json`.
- UI: górny pasek (przestrzenie Compose/Arrange/Mix — na razie tylko Compose aktywne, reszta w etapie 6; „Reset widoku”), dockview z panelami Przeglądarka, Step sequencer, Piano roll, Playlist, Mixer (zaślepki z opisem po polsku), pasek stanu. Układ zapisywany w localStorage (`src/ui/layoutStorage.ts`, odporny na błędy). Krzyżyki zamykania paneli ukryte.
- Teksty: `src/locale/pl.ts`.
- Moduły-zalążki: `src/engine`, `instruments`, `mixer`, `library`, `project` (store Zustand), `tutorial`.
- Skrypty: `scripts/security-report.mjs` → `SECURITY_REPORT.md`, `scripts/licenses-report.mjs` → `THIRD_PARTY_LICENSES.md` (wyjątki licencyjne zatwierdzone przez użytkownika czyta z `license-exceptions.json`).
- `install.bat` (sprawdza Node ≥ 22.12, `npm ci`, instalacja Electrona, build, testy, raporty), `start.bat` (build + uruchomienie Electrona).
- Sprawdzone w workspace: typecheck OK, 16 testów OK, build OK, uruchomienie Electrona pod Xvfb: okno działa, 5 paneli, reset widoku działa, `fetch` do internetu zablokowany, `require`/`process` niedostępne w oknie.

## 2026-11-24: nazwa, logo, repozytorium

- Program nazywa się **„Słuchaj Bażancie”** (pakiet `sluchaj-bazancie`). Logo użytkownika: `assets/logo.png`; znak w górnym pasku `src/ui/logo-mark.png` (białe linie), ikona okna `assets/icon.png`.
- Licencja: wszelkie prawa zastrzeżone (`LICENSE`, PL+EN); bity użytkownika należą do niego.
- Prywatne repozytorium GitHub: `OlekESdev/sluchaj-bazancie`.

## Etap 2: co jest zrobione (2026-11-24)

- `src/instruments/`: DSP od zera (`dsp/random.ts` mulberry32, `dsp/biquad.ts` RBJ, `dsp/util.ts`), generatory `kick, snare, clap, hat, perc, bass808, fx` (4–5 pokręteł, `randomize` dla „Wariant”, deterministyczne po seedzie). Rejestr w `registry.ts`. Glide 808 dojdzie w etapie 3 (piano roll).
- `src/project/`: `types.ts` (ProjectDoc v1: kanały, patterny z 64 krokami 0…127, bpm, swing, key), `commands.ts` (każda zmiana = komenda, `mergeKey` łączy kręcenie pokrętłem/malowanie w 1 krok cofania), `history.ts` (undo/redo, limit 200), `validate.ts` (naprawa wczytanego projektu), `persistence.ts` (TYMCZASOWY autozapis w localStorage `sb.project.v1`; zapis plików w folderze projektu — do zrobienia przy eksporcie), `defaultProject.ts` (startowy trap 140 BPM, F moll), `store.ts` (Zustand: doc, history, playing, engine status; osobne lekkie magazyny `usePlayhead`, `useMeter`).
- `src/engine/`: `scheduler.ts` (czysta logika, punkt odniesienia zamiast sumowania → brak dryfu, płynna zmiana tempa, swing 100% = triola), `clock.ts` (Web Worker z blob, tik 20 ms), `engine.ts` (AudioContext 44,1 kHz, wyprzedzenie 150 ms, kanał = Gain→StereoPanner→master 0,8→limiter, 808 mono z wyciszeniem 12 ms, odsłuch, diagnostyka `window.__sbDiag`), `bufferCache.ts` (LRU 300), `worklets/master-limiter.worklet.ts` (AudioWorklet, sufit −0,3 dBFS, szczyty do miernika).
- `src/library/presets.ts`: 36 presetów w 8 kategoriach z tagami + wyszukiwarka.
- UI: `ui/transport/Transport.tsx` (undo/redo, Play, pozycja, BPM przeciąganiem/wpisaniem, swing, miernik), `ui/sequencer/*` (siatka 16/32/64 kroków, malowanie, M/S, głośność, panorama, edytor dźwięku z pokrętłami, „Wariant”, odsłuch, nuta 808, kolejność, usuwanie), `ui/browser/SoundBrowser.tsx`, `ui/controls/Knob.tsx`, `ui/hotkeys.ts` (Spacja, Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z).
- Electron: `autoplayPolicy: no-user-gesture-required`, `backgroundThrottling: false`.
- Test 5 min: `scripts`/smoke w workspace: Electron pod Xvfb jako zwykły użytkownik, klik Play, odczyt `__sbDiag` (lateEvents musi być 0).

## Etap 3: co jest zrobione (2026-11-24)

- Format projektu **v2** (`validate.ts` migruje v1): `Pattern.notes` (Note: pitch, start/length w tickach, velocity, slide), `Channel.sample` (źródło: wygenerowana pętla albo import + kawałki: start 0…1, pitch, reverse). `TICKS_PER_STEP = 12` (1/32, 1/64, triole).
- `project/theory.ts`: skale (moll/dur), przyciąganie do skali, kroki skali, akordy diatoniczne (triada, 7, 9, sus2, sus4, power), siatki, rolki hi-hatów, humanizacja (seed).
- Nowe komendy: `addNotes`, `updateNotes` (z mergeKey przy przeciąganiu), `removeNotes`, `replaceNotes`, `setKey`, `setSample`, `setSlices`, `updateSlice`.
- Instrumenty: `GeneratorDef.engine` = buffer | synth | sampler; `ParamSpec.hidden` (ustawiane presetem) i `playback` (nie wpływa na render, np. `glide` 808). `generators/synth.ts` (2 oscylatory, filtr z obwiednią, ADSR, vibrato, formanty „aa”), `generators/sampler.ts` (pitch, attack, release, tone; kawałki od C3 = 48, bez cięcia chromatycznie od C4).
- `instruments/loops.ts`: oryginalne pętle soul (FM e-piano + winyl + taśma), chór (piły + formanty), smyczki, lo-fi piano (oscylatory rekurencyjne, szybkie), gitara (Karplus-Strong); w tonacji i tempie projektu. `instruments/slicer.ts`: cięcie równe i po transjentach (flux energii, próg adaptacyjny).
- Silnik: nuty planowane przy krokach z offsetem w tickach; głosy syntezatora (`engine/synthVoice.ts`, limit 48), sampler (`engine/sampleBank.ts`: pętle renderowane od ręki, importy z IndexedDB `sb-samples` przez `library/sampleStore.ts`), 808 glide (rampa playbackRate na grającym głosie; po przerwie nowa nuta startuje z poprzedniej wysokości), `noteOn/noteOff` dla klawiatury, `playheadTicks()` dla płynnej linii.
- UI: `ui/pianoroll/PianoRoll.tsx` (canvas; narzędzia Rysuj/Rolka/Glide, pieczątki akordów, siatka, tonacja + blokada skali, humanizacja, zaznaczanie Shift+przeciąganie, Delete, Ctrl+A, prawy klik usuwa, kółko = przewijanie, Shift+kółko w poziomie, Ctrl+kółko zoom, środkowy przycisk = przesuwanie widoku), `ui/sequencer/SlicerEditor.tsx` (fala, cięcie, wysokość i odwracanie kawałka, „Inna pętla”), przeglądarka z kategoriami Synth i Pętle + „Importuj audio…” z przypomnieniem o clearance, `ui/keyboardPiano.ts` (Z…M, Q…U, oktawa −/=). Domyślny układ: piano roll pod step sequencerem (LAYOUT_VERSION 2).
- Ograniczenie: importowane pliki są w IndexedDB programu (nie w folderze projektu) — do przeniesienia przy zapisie projektów do plików.

## Etap 4: co jest zrobione (2026-11-24)

- Format projektu **v3**: `Channel.group` (drums | bass | melody | fx, auto wg rodzaju; syntezator z tagiem „bass” → bass) i `Channel.mix` (trim, hpf, low/mid/high, comp, sat, reverb, delay, duck); `doc.mixer` (grupy, master, fx). Domyślne ustawienia w `src/mixer/defaults.ts` (np. HPF 300 Hz na hi-hatach, duck 0,35 na 808; grupy −4…−6 dB, master −1 dB).
- DSP od zera w `src/mixer/dsp/` (z testami): `strip.ts` (trim → HPF → EQ 120/1k/8k → kompresor → saturacja → panorama stałej mocy → fader, wygładzanie w bloku, mierniki), `compressor.ts` (miękkie kolano), `master.ts` (EQ → klej → soft clipper → głośność → limiter z wyprzedzeniem 2 ms → twardy sufit −1 dBFS), `lufs.ts` (BS.1770: ważenie K, momentary/short-term/integrated z bramkowaniem), `reverb.ts` (Freeverb), `delay.ts` (ping-pong w tempie: 1/8, 1/8 z kropką, 1/4).
- `src/mixer/worklets/mixer.worklet.ts` rejestruje sb-strip, sb-master, sb-reverb, sb-delay; `src/mixer/graph.ts` (MixerGraph): kanał (duck GainNode → pasek) → grupa → master → wyjście; wysyłki po faderze na Reverb/Delay, powroty do mastera; `previewInput` do mastera. Działa też w OfflineAudioContext (pod eksport w etapie 5). Stary `engine/worklets/master-limiter.worklet.ts` usunięty.
- „Duck from kick”: silnik przy każdym uderzeniu kicka planuje automatykę głośności duck (atak 3 ms, powrót ~150 ms) na kanałach z duck > 0.
- Mierniki: `project/meters.ts` (meterBus poza Reactem), rysowane na canvasie w jednej pętli (`ui/mixer/meterLoop.ts`). Master „za głośno” = redukcja limitera > 6 dB.
- UI: `ui/mixer/MixerPanel.tsx` (paski kanałów pogrupowane, grupy, Reverb, Delay, Master z LUFS, podpowiedź przy przesterze, przycisk „Pełny ekran” = maksymalizacja panelu w dockview), `Fader.tsx`, `MeterCanvas.tsx`, `faderMath.ts`. Knob ma `showValue`.

## Etap 5: co jest zrobione (2026-11-24)

- Format projektu **v4**: `doc.arrangement` (tracks, clips {patternId, track, start, length w krokach}, lanes {target kanał:volume|pan|filter|reverb|delay albo master:volume, points {step, value 0…1}}). Migracja v1–v3 w `validate.ts` (domyślnie klip pierwszego patternu).
- `engine/sequence.ts` (czyste): eventsAt / slicesAt / loopLength / songLength / automationAt + przeliczniki (głośność v², panorama, filtr 100 Hz·200^v). `engine/voices.ts` (VoicePlayer) i `engine/playStep.ts` (scheduleStep) są wspólne dla grania na żywo i eksportu — dlatego plik brzmi jak program.
- Automatyzacja: AudioParamy w worklecie (`autoGain`, `autoPan`, `autoLpf` na pasku, `autoGain` na masterze) + GainNode wysyłek; `MixerGraph.automate()` / `resetAutomation()`. Działa tylko w trybie „Utwór”.
- Silnik: `playMode` w store (Pattern/Utwór, przełącznik w transporcie; zmiana w trakcie grania restartuje od początku). `usePlayhead.songStep`; w trybie Utwór step sequencer pokazuje krok edytowanego patternu, jeśli właśnie gra.
- Węzły miksera dostają ustawienia startowe przez `processorOptions` (w OfflineAudioContext wiadomości przez port mogą dojść za późno).
- Eksport (`src/export/`): `plan.ts` (czasy kroków przez ten sam `advance` co na żywo, swing; pętla = 2 przebiegi, do pliku drugi; utwór z ogonem do −80 dB, maks. 6 s), `render.ts` (OfflineAudioContext 44,1 kHz, kompensacja opóźnienia limitera, LUFS pliku), `wav.ts` (PCM 24-bit), stemy = kopia projektu z jedną grupą, master bez kleju i clippera; puste stemy pomijane. `exporter.ts` + okno „Eksport do WAV”.
- Pliki projektów: `electron/storage.ts` (czyste fs, testy) + `electron/ipc.ts` (kanały project:* i export:*, sprawdzanie nadawcy, nazwy czyszczone, ścieżki tylko wewnątrz `Dokumenty\Słuchaj Bażancie\Projekty`; eksport przez systemowe okno zapisu, domyślnie `...\Eksport`). Preload API v2. Folder projektu: `projekt.json`, `samples\<id>.bin` (+ .json z nazwą), `versions\` (50 ostatnich). Zapis atomowy (tmp → rename).
- Renderer: `project/files.ts` (zapis/otwarcie/nowy, kopiowanie próbek IndexedDB ↔ folder, autozapis co 30 s; projekt bez nazwy dostaje „Beat RRRR-MM-DD” przy pierwszym autozapisie). Menu „Plik” w górnym pasku, okna Otwórz / Zapisz jako / Eksport, skróty Ctrl+S, Ctrl+O, Ctrl+E.
- UI: `ui/playlist/Playlist.tsx` (canvas: klipy, pędzel, siatka takt/ćwierćnuta/szesnastka, przesuwanie, wydłużanie, prawy przycisk usuwa, Ctrl+D kopia, dwuklik otwiera pattern, linie automatyzacji z punktami), `ui/sequencer/PatternPicker.tsx` (Nowy/Kopia/Nazwa/Usuń).
- Diagnostyka: `window.__sbRender(mode, kind, group?)` nagrywa bez zapisu i zwraca LUFS/szczyt.

## Etap 6: co jest zrobione (2026-11-24)

- Motywy fabryczne `src/theme/themes/`: graphite, flat, glass (te same klucze tokenów — test). Nowe tokeny: `primitive.color.backdrop`, `component.app.backdrop` (tło okna; w Glass gradient), `component.drawer.width`. Glass: półprzezroczyste szarości rgba + `semantic.blur` → `blur.md`.
- `theme/adjust.ts`: suwaki (gęstość, zaokrąglenia, tekst, rozmycie, wł./wył. rozmycia, ograniczenie animacji) liczone względem motywu fabrycznego (`base`), pozycje w polu `adjust`; kolory (`colorParts`, `withHex` zachowuje alfę, `setAccent` ustawia warianty akcentu).
- `theme/validate.ts`: motyw z pliku → scalony z bazowym, wartości z `; { } < > \ url( @import` odrzucane (odwołania `{warstwa.ścieżka}` dozwolone), pętle odwołań → odrzucony motyw.
- `theme/themeStore.ts`: motywy fabryczne + własne z `Dokumenty\Słuchaj Bażancie\Motywy\<id>.json`; edycja fabrycznego tworzy kopię `<id>-wlasny` „(własny)”; zapis 350 ms po zmianie; aktywny motyw w `Ustawienia\ustawienia.json` i kopia w localStorage (start bez mignięcia); `fs.watch` folderu → `theme:changed` → przeładowanie. `useTheme.version` przerysowuje canvasy.
- IPC: `theme:list/save/showFolder`, `settings:read/write` (tylko klucze `skroty`, `ustawienia`), preload API v3.
- Skróty: `ui/keys.ts` (akcje, domyślne, format „Ctrl+Shift+S” z kodów fizycznych, przypisywanie z zabieraniem innym akcjom, ostrzeżenie o klawiszach pianina), `ui/actions.ts` (rejestr poleceń wspólny dla skrótów i palety, plik `Ustawienia\skroty.json`), `ui/hotkeys.ts` (najpierw skróty, potem pianino; w polu tekstowym tylko skróty z Ctrl/Alt; przy otwartym oknie tylko Ctrl+K).
- Paleta poleceń Ctrl+K (`ui/palette/`): akcje + patterny + własne motywy, wyszukiwanie bez polskich znaków.
- Przestrzenie robocze: `DockArea` z domyślnymi układami Compose / Arrange (duża playlista) / Mix (duży mixer); układ każdej w localStorage (`beatmaker.layout.<ws>`, wersja 3); ostatnia przestrzeń pamiętana; „Reset widoku” resetuje bieżącą.
- Panel „Ustawienia” po prawej (nie zasłania programu): zakładki Wygląd (edytor motywu) i Skróty (edytor skrótów).

## Etap 7: co jest zrobione (2026-11-24)

- `src/tutorial/`: `types.ts` (Lesson, LessonStep: target = selektor CSS, title, text, button dla kroków bez zadania, panel/workspace do pokazania, `check(ctx)` na stanie projektu), `checks.ts`, `lessons/firstBeat.ts` (17 kroków: intro → kick → clap → hi-hat → play → 808 → nuty → glide → dodaj synth → akordy → mikser: ścisz hi-hat → reverb melodii → kopia patternu → playlista ≥4 klipy z 2 patternów → tryb Utwór + Play → eksport → gratulacje), `tutorial.ts` (stan w localStorage `sb.tutorial`: step/finished/seen/returnTo; projekt ćwiczebny „Pierwszy bit (ćwiczenie)” z `createPracticeProject()`; start/wznów/od nowa/przerwij; sprawdzanie przy każdej zmianie projektu/eksportu + co 500 ms; „Dobrze! ✓” i przejście po 0,9 s). Test `lesson.test.ts` przechodzi całą lekcję komendami (każdy krok najpierw niespełniony, po akcji spełniony, przedostatni = eksport).
- UI: `ui/tutorial/TutorialOverlay.tsx` (driver.js: `allowPageInteraction`, przyciski Wstecz/Przerwij/Pomiń/Zaczynamy w stopce okienka, odświeżanie pozycji co 400 ms; obrys aktywnego elementu w CSS), `LessonOffer` (karta przy pierwszym starcie), `HelpMenu` (Pomoc: wznów/od nowa/słowniczek/skróty), `Glossary.tsx` (okno słowniczka + dymek po 650 ms nad elementem, którego tekst to termin; `glossary.ts` dopasowuje też pierwsze/ostatnie słowo, np. „140 BPM”, „808/Bass”).
- Akcje `lesson` i `glossary` (F1) w palecie i skrótach. Wiersze step sequencera mają `data-channel`.
- Okna (z-index 10050) i menu są nad nakładką samouczka (10000).

## Etap 8: co jest zrobione (2026-11-25)

- `library/presets.ts`: `ARCHETYPES` (49 ręcznych, identyfikatory bez zmian) → `PRESETS = buildFactory(ARCHETYPES)` = 410 dźwięków. `library/factory.ts`: modyfikatory charakteru na kategorię (np. kick: Hard/Soft/Long/Short/Deep/High/Dusty/Clean) przesuwają parametry o ułamek zakresu (log dla Hz/s), dodają tag charakteru i usuwają przeciwny; pętle dostają wersje B i C (inne ziarno). `GENRES`, `CHARACTERS`.
- Wyszukiwarka: indeks tekstowy liczony raz (nazwa, kategoria, tagi + polskie synonimy: stopa, werbel, ciemny, brudny…), bez polskich znaków; filtry gatunek/charakter. Dźwięki renderują się przy pierwszym odsłuchu (nie wszystkie na starcie — szybszy start).
- CC0: `electron/storage.ts` (`addCc0`: SHA-256 w procesie głównym, plik do `Biblioteka\CC0\<sha16>.<ext>`, `rejestr.json` + czytelny `REJESTR.md`, duplikaty po SHA pomijane, tylko wav/mp3/ogg/flac/m4a/aiff), IPC `library:list/add/read/showFolder`, preload API v4. `library/cc0.ts` (import z potwierdzeniem licencji, dekodowanie jako sprawdzenie pliku, IndexedDB do grania, `ensureCc0Sample` przywraca plik z biblioteki). UI: chip „CC0”, przycisk „Import CC0…” (`ui/browser/Cc0Dialog.tsx`), znaczek CC0 na liście, w slicerze zamiast ostrzeżenia o clearance — „✓ CC0 · autor · źródło”. Akcja `cc0Import` w palecie.
- Dźwięki tonalne (808, synth, pętle) mają znaczek ♪ „gra w tonacji projektu”.

## Dodatki po etapie 8 (2026-11-25)

- `src/import/`: `song.ts` (format pośredni), `midi.ts` (SMF 0/1, running status, tempo, nazwy, programy, kanał 10 = perkusja GM), `flp.ts` (FL Studio: zdarzenia 1/2/4 bajty + tekst/dane z varint; tempo 156, kanały 64 + nazwa 203 + ścieżka sampla 196, patterny 65 + nazwa 193, nuty 224 po 24 bajty; teksty UTF-16LE; patterny układane po kolei — układ playlisty i brzmienia wtyczek FL nie są przenoszone; nie testowane na prawdziwym .flp, tylko na syntetycznym), `toProject.ts` (perkusja GM → osobne kanały kratek, kanały FL po nazwie, melodia/bas → nuty z presetem po programie GM/nazwie/wysokości, utwór dzielony na patterny po 4 takty z łączeniem powtórzeń, klipy na playliście, tonacja z profili Krumhansla), `tempo.ts` (obwiednia uderzeń + autokorelacja 60–180 BPM, faza i „raz” taktu; `barSlices` tnie na takty, max 64 kawałki), `importBeat.ts`.
- UI: Plik → „Importuj bit (MIDI / FL Studio)…” (okno z podsumowaniem), „Nowy…” → okno szablonów (`library/templates.ts`: trap 140, drill 142, boom bap 90, lo-fi 80, pop 110, house 124, soul chop 88, minimal 808 75, laid-back abstract 85), „Kosz projektu (n)”. Importuj audio: nagranie > 6 s → wykryte tempo, cięcie na takty i przycisk „Ustaw tempo projektu na X BPM”.
- Kosz: `doc.trash` (opcjonalne pole, wersja formatu dalej 4), `removeChannel`/`removePattern` odkładają element (z kratkami, nutami, automatyką / klipami), `restoreFromTrash`, `emptyTrashItem`; max 30; walidowany przy wczytaniu.
- Diagnostyka: `window.__sbImportBeat(bytes, name)`.

## Voice Studio (2026-11-25)

- Bez nowych zależności. `src/voice/`: `types.ts` (sesja `doc.voice`: nagrania, klipy w sekundach, ustawienia, presety Podcast/Pop/Trap/Radio), `validate.ts`, `commands.ts` (dodanie nagrania z kompensacją opóźnienia, podział, przycinanie obu krawędzi, fade, przesuwanie, głośność klipu, kolejność efektów, usuwanie — wszystko przez historię), `dsp/` (`fft.ts`, `denoise.ts` — odejmowanie widmowe z profilem z najcichszych 15% ramek, `gate.ts` — bramka/ekspander z wyprzedzeniem 2 ms, `pitch.ts` — YIN na sygnale /2 + kwantyzacja do skali z szybkością i humanize + PSOLA z formantem, `chain.ts` — EQ HPF 24 dB/mid/presence 4,2 kHz/air 12 kHz, kompresor, de-esser z dokładnym podziałem pasma, reverb, ping-pong delay, limiter z wyprzedzeniem, `mixdown.ts`), `render.worker.ts` (obróbka w tle, cache części „przed rackiem”), `recorder.worklet.ts` (nagrywanie próbka w próbkę od zadanego czasu zegara audio + miernik), `studio.ts` (mikrofon, nagrywanie z bitem/bez, odtwarzanie przez master z limiterem, A/B bez zatrzymywania, eksport), `ogg.ts` + `opus.ts` (WebCodecs AudioEncoder → własny muxer Ogg/Opus, CRC32, pre-skip z OpusHead kodera).
- Electron: wyjątek w uprawnieniach — tylko `media` z samym audio i tylko dla własnego okna `file://` (`isAllowedMediaRequest/Check`, testy). IPC `export:audio` (wav/ogg).
- UI: `ui/voice/` (`VoiceStudio.tsx`, `Waveform.tsx`, `waveGeometry.ts` + testy), panel `voice` dokładany też do starszych zapisanych układów, przestrzeń „Vocal” (Ctrl+4), F10, tokeny `component.voice.*` we wszystkich motywach.
- Nagrania: WAV 24-bit mono w IndexedDB i w `samples\` folderu projektu (`importedIds` obejmuje nagrania). Maks. 6 min na nagranie, 64 nagrania, 256 klipów.
- MP3 świadomie pominięte (brak wbudowanego kodera, LAME = LGPL).
- Diagnostyka: `window.__sbVoice` (`addSynthetic`, `renderNow`, `build`, `state`). Smoke w xvfb: syntetyczny wokal, preset Trap, podział, WAV/OGG/z bitem, A/B, odtwarzanie z bitem. Mikrofon sprawdzalny tylko na komputerze użytkownika.

## Przegląd lekcji (2026-11-25)

- Lekcja przechodzona automatycznie prawdziwymi kliknięciami (smoke `tour.cjs`, 23 kroki, z eksportem). Poprawione: krok „Akordy” podawał nieistniejącą opcję „moll” i zostawiał narzędzie Glide (teraz „triada” + automatyczny powrót do „Rysuj” — `onEnter` w kroku), kroki miksera w przestrzeni Mix (w dolnym panelu nie było widać suwaków), „Wariacja” nie zasłania już kratek, „Utwór” — zatrzymanie odtwarzania na starcie kroku (program sam przełącza na Utwór przy stawianiu klipów, więc krok mijał od razu), okienko lekcji nie zasłania menu Plik (warstwy: lekcja 10040, menu nad nią, dialogi 10050), okno eksportu zamyka się samo przed kolejnym krokiem, „Dobrze!” bez migania, obramowanie podświetlenia do środka (panele je obcinały), stopka okienka zawija się.
- Nowe kroki: Voice Studio (preset), nagranie (z „Dalej bez nagrywania”), oraz przegląd: menu Plik (szablony, import bitu, kosz), własne dźwięki (import audio, slicer, CC0), automatyzacja i ścieżki, paleta/pomoc/ustawienia/klawiatura-pianino.

## Gotowe rzeczy i asystent (2026-11-25)

- `library/ideas.ts`: 14 progresji (8 taktów, stopnie skali), 9 stylów akordów, 10 melodii, 8 linii basu — `buildIdea(kind, style, prog, key, 'A'|'B', octave)`; test sprawdza każdą kombinację (nuty w skali, bez nakładania).
- `library/ideaCommands.ts`: `insertIdea` (8 taktów = pattern „… B”), `applyGroove`, `autoArrange` (Intro bez bębnów/basu, Zwrotka bez głównej melodii, 12 bloków po 4 takty). `library/assist.ts`: `nextTip`/`tipCommands` (asystent), `ideaSteps`.
- `library/templates.ts`: 27 gotowych bitów (perkusja + bas + akordy + melodia + układ utworu), `randomTemplate(seed)`. 9 szablonów z master-planu zachowało id i tempo.
- Biblioteka: 897 dźwięków (nowe archetypy; test: 800–1100). Wokal: 16 presetów łańcucha, 12 presetów strojenia (`TUNE_PRESETS`).
- UI: `ui/ideas/` (okno Gotowe pomysły F2, Jak to zrobić? F3, stan), `ui/coach/Coach.tsx` (pasek „Co dalej?”; gdy ukryty zostaje pusty `.coach-slot`, bo siatka okna ma 4 wiersze), `ui/file/beatPreview.ts` (odsłuch refrenu przez render offline), nowe okno „Nowy projekt”.
- Smoke `ready.cjs`: odsłuch ~2 s, asystent prowadzi pusty projekt do ułożonego utworu, wstawianie pomysłów, losowy bit; `tour.cjs` (lekcja, 23 kroki) dalej przechodzi.

## Pasek playlisty, klipy audio, Moje bity (2026-11-26…28)

- Playlista: poziomy suwak (`ui/playlist/HScroll.tsx`), klipy audio (`Clip.channelId`, np. producer tag; `ui/playlist/audioClips.ts`).
- Moje bity: nadawanie nazwy przy zapisie (Ctrl+S pyta, gdy bit nie ma własnej nazwy), panel `beats` z odsłuchem, zmianą nazwy, kopią i koszem (`Usunięte projekty`). Ikona na pasku zadań: shim `resources/app` + `setAppDetails`.

## Animacje, wygląd, efekty wokalu, Centrum nauki (2026-11-28)

- **Wygląd:** `ThemeAdjust` ma nowe pola: `anim` (off/subtle/normal/lively), `speed`, `font`, `panelAlpha`, `glow`, `backdrop` (theme/solid/aurora), `stepShape`. Część trafia do tokenów (skala ruchu = 1/tempo, `font.family.ui`, `step.radius`), reszta jako `html[data-anim|data-backdrop|data-step-shape]` + zmienne `--x-glow/--x-panel-alpha/--x-speed` (`themeStore.applyExtras`). Stare pliki: `reduceMotion: true` = animacje wyłączone. `theme/palettes.ts`: 10 palet + losowa (szkło zachowuje półprzezroczyste szarości). Jeden krok „Cofnij” dla palety/losowania/resetu (`useThemeUndo`).
- **Animacje:** `ui/motion.css` — wejścia okien, menu, szuflady, asystenta, list (po kolei), wciśnięcie przycisków, uniesienie kart, „podskok” włączonej kratki, poświata kratek i przycisku Graj (puls), zorza (osobny `div.backdrop-fx` w index.html — pseudo-element body nie był widoczny), obwódka podświetlenia w lekcji. Wszystko liczone od tokenów ruchu, więc „wyłączone” i `prefers-reduced-motion` działają wszędzie. Kolor panelu maluje tylko `.dv-groupview` (zagnieżdżone warstwy dockview dawały pełny kolor przy półprzezroczystości).
- **Efekty wokalu:** `voice/dsp/creative.ts` — przester (tanh z asymetrią + filtr barwy), filtr (LP/HP/BP z rezonansem), lo-fi (bity + sample&hold), chorus i dubel (stereo, modulowane opóźnienia), phaser (4 all-passy + sprzężenie). `fullOrder()` dokłada brakujące efekty (stare projekty: przed delay/reverb). Presety przechodzą przez `CREATIVE_OFF` i `fullOrder`; 8 nowych presetów (24 razem). Wyłączone efekty kreatywne zwijają gałki.
- **Centrum nauki:** silnik lekcji z rejestrem `tutorial/lessons/index.ts` (8 lekcji), postęp każdej lekcji w `sb.tutorial.lessons` (zgodność ze starym zapisem), projekt ćwiczebny per lekcja (`practice`: funkcja albo 'none'), `demo` w kroku („✨ Zrób to za mnie”, `tutorial/demo.ts`), `free` (bez przyciemnienia), zwijanie okienka do paska (`TutorialPill`), pasek postępu, `LearningCenter.tsx`. `TutorialCtx` zna przestrzeń, okna, szufladę, motyw (teraz/na starcie kroku), nazwę projektu i pokazane panele. Diagnostyka `window.__sbTutorial` (start/state/demo/check/next).
- Pasek górny: przy długiej nazwie bitu menu Plik zwijało się do zera (lekcja nie mogła go podświetlić) — elementy nie kurczą się, nazwa programu chowa się poniżej 1560 px. `.app` i `.app__main` mają `overflow: clip` (podświetlanie w lekcji przewijało główny obszar w bok).
- **Podpowiedzi przy pracy:** `library/hints.ts` (czysta funkcja `panelHint(panel, stan, odhaczone)`, reguły dla 6 paneli, test), `ui/hints/PanelHint.tsx` (dymek w rogu panelu, `sb.hints` = włączone + odhaczone, ukryte w lekcji). Panel w DockArea: `.panel-shell` (pozycja) > `.panel-content` (przewijanie) + dymek.
- Smoke: `lessons2.cjs` przechodzi wszystkie 8 lekcji klikając „Zrób to za mnie” / przycisk kroku; `tour.cjs` (Pierwszy bit prawdziwymi kliknięciami) dalej przechodzi.

## Znane problemy / do decyzji

- **Licencje:** wyjątki zatwierdzone przez użytkownika 2026-11-23 (lightningcss MPL-2.0, graceful-fs BlueOak-1.0.0, tslib 0BSD; wszystko narzędzia budowania) — zapisane w `license-exceptions.json`.
- `npm audit signatures` nie działa w workspace Claude (lustro rejestru); na komputerze użytkownika uruchamia się w `install.bat`.
- Dostęp Claude do komputera użytkownika: brak powłoki (device_bash). Pliki zapisywane przez narzędzia mostka; instalacja i start przez pliki .bat.

## Notatki techniczne

- Mostek plików: zapis do `.npmrc` jest zablokowany. Ponowny commit z tej samej ścieżki `stagedPath` potrafi wysłać starą treść — przy poprawkach kopiuj plik do NOWEGO katalogu w `/mnt/user-data/outputs/` i po zapisie sprawdź przez `device_stage_files` + `cmp`.
- Sterowanie komputerem: Eksplorator, Terminal i cmd są tylko w trybie „click” (bez pisania). Nawigacja: Ten komputer → C: → Użytkownicy → olesl → Documents → beat-maker; dwuklik na .bat. Okno programu to `electron.exe` (dostęp „full”); po uruchomieniu kliknąć jego ikonę na pasku zadań.
- **Windows nie rozróżnia wielkości liter w nazwach plików:** `Glossary.tsx` i `glossary.ts` w jednym folderze zepsuły build u użytkownika (komponent przemianowany na `GlossaryPanel.tsx`). Test `electron/filenames.test.ts` pilnuje tego. Na komputerze użytkownika został plik-zaślepka `src/ui/tutorial/Glossary.tsx` z `@usuniety` (most nie kasuje plików) — test go pomija.
- Słownik pisowni Chromium wyłączony w `main.ts` (próbował łączyć się z redirector.gvt1.com).

- Testowanie okna w workspace: Electron nie startuje jako root z sandboxem; uruchamiać jako zwykły użytkownik pod `xvfb-run`.
- Preload musi być CommonJS (sandbox) — dlatego `tsconfig.electron.json` używa `module: Node16` bez `"type": "module"` w package.json.

## Pętla w tle
- Przy każdej wbudowanej pętli w przeglądarce dźwięków jest przycisk „🔁 Tło”: dodaje całą pętlę (bez cięcia) i układa ją klip za klipem na wolnej ścieżce playlisty, od początku do końca utworu. Jedno Ctrl+Z cofa całość. Test: `arrangement.test.ts`.
- „🔁 Do patternu”: cała pętla (bez cięcia) jako dźwięk w bieżącym patternie, uderzany na początku i co długość pętli. Test: `arrangement.test.ts`.

## Płynne przejścia (playlista)
- „✨ Przejście” w pasku playlisty: 6 rodzajów (pojawianie się, wyciszenie, otwieranie filtra, zamulenie przed wejściem, stop, przyciszenie), długość 1 uderzenie–4 takty. Przejście liczone wokół zaznaczonego klipu; bez zaznaczenia: pojawianie się na początku, wyciszenie na końcu utworu.
- Nowy filtr całego bitu (dolnoprzepustowy przed masterem) i cel automatyzacji „Master: Filtr”. Nowe przejście zastępuje stare punkty w tym samym zakresie. Testy: `arrangement.test.ts`.

## Klipy bez przerwy
- Stykające się klipy audio tego samego dźwięku grają jako jeden ciągły głos (`audioChain` w `sequence.ts`, `loopTicks` → `AudioBufferSourceNode.loop` w `voices.ts`): bez ponownego startu, wyciszenia i kliknięcia na łączeniu.
- Generator pętli renderuje z zapasem 2,5 s i dokłada ogon na początek (`foldTail`), bez wyciszania brzegów — koniec pętli przechodzi w jej początek płynnie.
- Poprawka: uderzenia samplera w step sequencerze grają cały dźwięk (wcześniej były ucinane po jednym kroku, przez co pętla „Do patternu” grała tylko początek).
- `__sbRender` przyjmuje `probe` (sekundy) i zwraca głośność w oknach 10 ms (test łączeń). Testy: `audioClip.test.ts`, `loops.test.ts`.

## Język angielski i układ okienek
- `src/locale/en.ts`: pełne angielskie teksty (ten sam kształt co `pl.ts`, sprawdzany przez TypeScript — typ `Strings`). `src/locale/lang.ts`: `LANG` (z `localStorage['sb.lang']`) i `t(pl, en)` dla tekstów w lekcjach, podpowiedziach, gotowych pomysłach, szablonach, paletach i komunikatach zapisu. Eksport `pl` daje teksty w wybranym języku.
- Przełącznik: Ustawienia (na górze, `LanguagePicker`) i menu Pomoc. Zmiana zapisuje bit i przeładowuje okno przez główny proces (`app:reload`), bo nawigacja ze strony jest zablokowana. Okna zapisu (WAV/OGG/stemy) też mają angielskie tytuły.
- Okienka: przyciski w rogu każdej grupy (`GroupActions` w `DockArea.tsx`): ⧉ pływające okno / ⊟ przypnij, ⤢ powiększ. Włączone okna pływające (w granicach okna programu), kursor „łapki” na kartach, szerszy i podświetlany uchwyt zmiany rozmiaru. Podpowiedź o układzie okienek w sekwencerze i playliście, odpowiedź w „Jak to zrobić?”, krok „Okienka” w lekcji „Wycieczka”.

## Wydanie dla innych
- Decyzje użytkownika: program darmowy, instalator .exe przez electron-builder 26.18.0 (MIT, tylko budowanie), pobieranie z GitHub Releases, neutralne nazwy zamiast znaków towarowych/artystów.
- Zmiany nazw: „Auto-Tune” → „Automatyczne strojenie / Pitch correction”, „Robot (T-Pain)” → „Robot (mocny efekt)”, opis szablonu bez nazwiska artysty.
- `package.json` → `build` (NSIS, Windows x64, wybór folderu, skróty, licencja w instalatorze, PL/EN, `publish: null` — brak aktualizacji), skrypt `npm run dist`, `zbuduj-instalator.bat` (budowanie na Windowsie; na Linuksie krok NSIS wymaga Windowsa). `scripts/notices.mjs` tworzy THIRD_PARTY_NOTICES.txt (licencje bibliotek w programie). LICENSE: punkt 3a — darmowa licencja dla użytkowników.
- `main.ts`: w wersji z instalatora pomijamy `setAppDetails` (start.vbs nie istnieje). Spakowana wersja (linux dir) przetestowana: start z asar, dźwięk, zapis plików, render.
- Do decyzji użytkownika: licencje narzędzi electron-buildera spoza listy (BlueOak-1.0.0, Python-2.0, WTFPL — wszystkie liberalne, tylko budowanie); `npm audit`: 6 umiarkowanych w narzędziach budowania (nie trafiają do programu).

## Porządek w repozytorium (2026-11-29)
- README to teraz krótki opis aplikacji (zrzut ekranu `docs/screenshot.png`, pobieranie, funkcje, licencja, akapit po angielsku). Pełna instrukcja: `docs/MANUAL.md` (EN) i `docs/INSTRUKCJA-PL.md`; uruchamianie ze źródeł, instalator i struktura kodu: `docs/BUILDING.md`; ten dziennik: `docs/PROGRESS.md`.
- Opis i tematy repozytorium ustawione (przez przeglądarkę). Wydanie v0.1.0: formularz przygotowany, instalator dołącza i publikuje właściciel (z tej sesji nie można tworzyć wydań ani wgrać pliku). Wyjątki licencji narzędzi electron-buildera — zgoda użytkownika jest, wpis do license-exceptions.json do zrobienia (zapis zablokowany w tej sesji).
- GitHub po angielsku (decyzja użytkownika): README, `docs/MANUAL.md`, `docs/BUILDING.md`, zrzut ekranu z angielskiej wersji, opis repozytorium i wydania po angielsku. Nazwy patternów z szablonów („Refren”, „Zwrotka”) i status „Nowy projekt” tłumaczone w wersji angielskiej.

## Nowa nazwa: Pheasant (2026-11-29)
- Decyzja użytkownika: program nazywa się **Pheasant** (logo z bażantem zostaje). Zmienione: nazwa w oknie i tekstach, `package.json` (name/productName), instalator `Pheasant-Setup-<wersja>.exe`, skróty, pliki .bat, dokumentacja, LICENSE („dawniej Słuchaj Bażancie”). Identyfikator aplikacji (`pl.sluchajbazancie.app`) i klucze `sb.*` zostają, żeby przypięte skróty i ustawienia działały.
- `electron/folders.ts`: foldery w Dokumentach to teraz `Pheasant\Projects|Deleted projects|Exports|Themes|Settings|Library`; przy pierwszym uruchomieniu stare `Słuchaj Bażancie\Projekty…` są przenoszone (zmiana nazwy, bez kopiowania; przy błędzie zostaje stary folder). Dane okna (`userData`) zostają w starym folderze, jeśli istnieje. Testy: `folders.test.ts`; sprawdzone w uruchomionym programie.
- Nowe zrzuty ekranu po angielsku: `docs/screenshot.png`, `screenshot-mixer.png`, `screenshot-voice.png`.
- Repozytorium przemianowane na `OlekESdev/pheasant` (stary adres przekierowuje), opis po angielsku, szkic wydania „Pheasant 0.1.0” z angielskim opisem; plik `Pheasant-Setup-0.1.0.exe` (SHA-256 160cead5…) dołącza i publikuje właściciel.

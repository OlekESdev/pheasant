# PROGRESS

Dziennik pracy dla kolejnych sesji. Czytaj na początku każdego czatu.

## Stan

- **Aktualny etap:** 1 (szkielet i bezpieczeństwo) — UKOŃCZONY 2026-11-23. Claude sam uruchomił `install.bat` i `start.bat` na komputerze użytkownika: oba raporty CZYSTE (0 podatności, podpisy OK, licencje OK), okno działa, „Reset widoku” działa.
- **Etap 2 (dźwięk i perkusja): ZBUDOWANY 2026-11-24**, sprawdzony w workspace (92 testy, 5 min odtwarzania w Electronie bez spóźnień). Na komputerze użytkownika: 5 min gry startowego bitu, 0 spóźnionych uderzeń, opóźnienie 10 ms. Czeka na odsłuch i OK użytkownika.
- Etap 2 zaakceptowany przez użytkownika („ok”, 2026-11-24).
- **Etap 3 (melodia): ZBUDOWANY 2026-11-24**, 130 testów, przeklikany w Electronie (808 z glide, akordy syntezatora, pętla pocięta na 11 kawałków, odtwarzanie bez spóźnień). Czeka na test i OK użytkownika.
- **Następny krok:** etap 4 (mikser: kanały, grupy, wysyłki, master, mierniki, „Duck from kick”).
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

## Znane problemy / do decyzji

- **Licencje:** wyjątki zatwierdzone przez użytkownika 2026-11-23 (lightningcss MPL-2.0, graceful-fs BlueOak-1.0.0, tslib 0BSD; wszystko narzędzia budowania) — zapisane w `license-exceptions.json`.
- `npm audit signatures` nie działa w workspace Claude (lustro rejestru); na komputerze użytkownika uruchamia się w `install.bat`.
- Dostęp Claude do komputera użytkownika: brak powłoki (device_bash). Pliki zapisywane przez narzędzia mostka; instalacja i start przez pliki .bat.

## Notatki techniczne

- Mostek plików: zapis do `.npmrc` jest zablokowany. Ponowny commit z tej samej ścieżki `stagedPath` potrafi wysłać starą treść — przy poprawkach kopiuj plik do NOWEGO katalogu w `/mnt/user-data/outputs/` i po zapisie sprawdź przez `device_stage_files` + `cmp`.
- Sterowanie komputerem: Eksplorator, Terminal i cmd są tylko w trybie „click” (bez pisania). Nawigacja: Ten komputer → C: → Użytkownicy → olesl → Documents → beat-maker; dwuklik na .bat. Okno programu to `electron.exe` (dostęp „full”); po uruchomieniu kliknąć jego ikonę na pasku zadań.
- Słownik pisowni Chromium wyłączony w `main.ts` (próbował łączyć się z redirector.gvt1.com).

- Testowanie okna w workspace: Electron nie startuje jako root z sandboxem; uruchamiać jako zwykły użytkownik pod `xvfb-run`.
- Preload musi być CommonJS (sandbox) — dlatego `tsconfig.electron.json` używa `module: Node16` bez `"type": "module"` w package.json.

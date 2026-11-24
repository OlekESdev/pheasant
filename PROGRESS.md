# PROGRESS

Dziennik pracy dla kolejnych sesji. Czytaj na początku każdego czatu.

## Stan

- **Aktualny etap:** 1 (szkielet i bezpieczeństwo) — UKOŃCZONY 2026-11-23. Claude sam uruchomił `install.bat` i `start.bat` na komputerze użytkownika: oba raporty CZYSTE (0 podatności, podpisy OK, licencje OK), okno działa, „Reset widoku” działa.
- **Następny krok:** etap 2 (dźwięk i perkusja), po OK użytkownika.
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

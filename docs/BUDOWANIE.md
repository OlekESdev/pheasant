# Uruchamianie ze źródeł i budowanie instalatora

## Wymagania

- Windows 10 lub 11 (64-bit)
- [Node.js](https://nodejs.org) w wersji LTS (22.12 lub nowszej)

## Pierwsze uruchomienie

1. Zainstaluj Node.js LTS.
2. Kliknij dwukrotnie `install.bat` i poczekaj na komunikat „Gotowe!”. Skrypt instaluje zależności z zablokowanymi skryptami instalacyjnymi, pobiera Electron i tworzy raporty `SECURITY_REPORT.md` i `THIRD_PARTY_LICENSES.md`.
3. Kliknij dwukrotnie `start.bat`. Program zbuduje się i otworzy.


## Codzienne uruchamianie

Kliknij dwukrotnie `start.bat`.

## Skrót z ikoną

Przy pierwszym uruchomieniu przez `start.bat` program sam tworzy skrót **„Słuchaj Bażancie”** z własną ikoną: na pulpicie i w folderze programu. Skrót otwiera program bez czarnego okna, a na pasku zadań widać ikonę programu zamiast Electrona. Skrót możesz przypiąć do paska zadań albo menu Start. Nawet stara ikonka Electrona (atom) otwiera teraz program, a nie puste okno. Jeśli go usuniesz i chcesz odtworzyć, skasuj plik `.skrot-utworzony` w folderze programu i uruchom `start.bat`.


## Instalator dla innych

1. Kliknij dwukrotnie `zbuduj-instalator.bat` (albo w terminalu: `npm install`, potem `npm run dist`).
2. Po kilku minutach w folderze `release` pojawi się `Sluchaj-Bazancie-Setup-<wersja>.exe`. Ten plik dodaje się do wydania (GitHub Releases).
3. Instalator nie jest podpisany certyfikatem, więc przy pierwszym uruchomieniu Windows pokaże ekran „System Windows ochronił ten komputer” → „Więcej informacji” → „Uruchom mimo to”.
4. Nowa wersja: zmień `version` w `package.json`, zbuduj instalator jeszcze raz i dodaj nowe wydanie. Program nie aktualizuje się sam i nie łączy się z internetem.

## Testy i raporty

- `npm test` — testy (Vitest)
- `npm run typecheck` — sprawdzenie typów
- `npm run report:security` — `npm audit` i podpisy paczek → `SECURITY_REPORT.md`
- `npm run report:licenses` — licencje wszystkich bibliotek → `THIRD_PARTY_LICENSES.md` (dozwolone MIT, Apache-2.0, BSD, ISC; wyjątki dla narzędzi budowania w `license-exceptions.json`)

## Struktura

| Folder | Zawartość |
| --- | --- |
| `electron/` | Proces główny: okno, zapis plików, zabezpieczenia |
| `src/engine/` | Transport, planowanie nut, silnik dźwięku |
| `src/instruments/` | Syntezatory perkusji, 808, syntezator melodyczny, sampler, pętle |
| `src/mixer/` | Kanały, grupy, efekty, master, LUFS |
| `src/voice/` | Voice Studio: nagrywanie, strojenie, efekty wokalu |
| `src/project/` | Projekt, cofanie zmian, zapis, walidacja |
| `src/library/` | Biblioteka dźwięków, szablony, gotowe pomysły |
| `src/ui/` | Interfejs |
| `src/theme/` | Motywy i wygląd |
| `src/tutorial/` | Lekcje |
| `src/locale/` | Teksty interfejsu (`pl.ts`, `en.ts`) |

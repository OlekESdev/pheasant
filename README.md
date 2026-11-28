<p align="center"><img src="assets/logo.png" alt="Słuchaj Bażancie" width="420"></p>

# Słuchaj Bażancie

Darmowy program do robienia bitów na Windows. Step sequencer, piano roll, playlista, mikser i nagrywanie wokalu w jednym oknie, z lekcjami dla osób, które nigdy nie robiły muzyki. Działa bez internetu i bez zakładania konta.

![Słuchaj Bażancie](docs/screenshot.png)

## Pobieranie

Najnowszy instalator jest w zakładce [Releases](../../releases/latest). Pobierz plik `Sluchaj-Bazancie-Setup-<wersja>.exe`, uruchom go i przejdź przez instalację.

Instalator nie ma podpisu cyfrowego, więc Windows przy pierwszym uruchomieniu może pokazać okno „System Windows ochronił ten komputer”. Kliknij wtedy „Więcej informacji”, a potem „Uruchom mimo to”.

**Wymagania:** Windows 10 lub 11, 64-bit.

## Co jest w środku

- **Perkusja i melodie** — step sequencer do rytmów, piano roll z blokadą skali i akordami jednym kliknięciem, 808 z glide, rolki hi-hatów, swing.
- **Utwór** — playlista z patternami, pojedynczymi dźwiękami (np. producer tag), automatyzacją i gotowymi przejściami.
- **Mikser** — kanały z EQ, kompresorem i saturacją, grupy, pogłos i echo, master z limiterem i miernikiem LUFS.
- **Wokal** — nagrywanie z mikrofonu, cięcie na fali, automatyczne strojenie, odszumianie i ponad 20 presetów efektów.
- **Dźwięki** — prawie 900 dźwięków generowanych przez program, które możesz używać w bitach na sprzedaż, oraz import własnych sampli i plików CC0.
- **Gotowce** — 27 gotowych bitów w 10 gatunkach i generator melodii, akordów, basu i rytmów pasujących do tonacji.
- **Nauka** — 8 lekcji krok po kroku z przyciskiem „Zrób to za mnie”, podpowiedzi przy pracy i słowniczek pojęć.
- **Eksport** — WAV 24-bit całego utworu, pętli albo osobnych ścieżek (stemy).
- **Po swojemu** — motywy, palety kolorów, animacje, własne skróty i okienka, które można dowolnie przestawiać.
- **Język** — polski i angielski.
- **Import** — pliki MIDI i projekty FL Studio (.flp).

Pełny opis funkcji i skrótów klawiszowych: [docs/INSTRUKCJA.md](docs/INSTRUKCJA.md).

## Twoje bity

Projekty zapisują się same w folderze `Dokumenty\Słuchaj Bażancie`. Bity zrobione w programie należą do Ciebie i możesz je publikować i sprzedawać. Za sample z cudzych nagrań odpowiadasz sam — do ich sprzedaży potrzebna jest zgoda właściciela praw.

## Uruchamianie ze źródeł

Zobacz [docs/BUDOWANIE.md](docs/BUDOWANIE.md). Program jest napisany w TypeScript (Electron, React, Web Audio); syntezatory, efekty i silnik dźwięku są napisane od zera.

## Licencja

Program można za darmo pobrać, zainstalować i używać, także do tworzenia muzyki na sprzedaż. Nie wolno go rozpowszechniać ani modyfikować — zamiast pliku udostępnij link do tej strony. Pełna treść: [LICENSE](LICENSE).

---

**English:** Słuchaj Bażancie is a free beat-making app for Windows with a step sequencer, piano roll, playlist, mixer and vocal recording, plus step-by-step lessons for beginners. It works offline and the interface is available in English (Settings → Language). Download the installer from [Releases](../../releases/latest).

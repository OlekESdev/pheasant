<p align="center"><img src="assets/logo.png" alt="Słuchaj Bażancie" width="520"></p>

# Słuchaj Bażancie

Twój osobisty program do robienia bitów. Działa w całości na Twoim komputerze, bez internetu.

## Pierwsze uruchomienie

1. Zainstaluj **Node.js LTS** ze strony [nodejs.org](https://nodejs.org) (zielony przycisk „LTS”). To jedyna rzecz instalowana ręcznie.
2. Kliknij dwukrotnie **`install.bat`** i poczekaj, aż napisze „Gotowe!”. Robisz to tylko raz i po każdej większej aktualizacji, o którą poprosi Claude.
3. Kliknij dwukrotnie **`start.bat`**. Otworzy się okno programu.

Jeśli coś pójdzie nie tak, zrób zrzut ekranu okna z błędem i wyślij go Claude.

## Codzienne uruchamianie

Kliknij dwukrotnie `start.bat`.

## Gdzie co jest zapisane

| Co | Gdzie |
| --- | --- |
| Program | Ten folder |
| Ułożenie paneli | Pamięć programu w `%APPDATA%\Słuchaj Bażancie` |
| Zaimportowane próbki audio | Pamięć programu w `%APPDATA%\Słuchaj Bażancie` |
| Projekty | `Dokumenty\Słuchaj Bażancie\Projekty\<nazwa>` — plik projektu, kopie próbek i 50 poprzednich wersji. Autozapis co 30 sekund |
| Eksport WAV | Domyślnie `Dokumenty\Słuchaj Bażancie\Eksport` (miejsce wybierasz przy zapisie) |
| Motywy wyglądu | Fabryczne: Graphite, Flat, Glass. Własne: `Dokumenty\Słuchaj Bażancie\Motywy` (pliki JSON, zmiana pliku od razu widoczna w programie) |
| Biblioteka CC0 | `Dokumenty\Słuchaj Bażancie\Biblioteka` — pliki CC0, `rejestr.json` i `REJESTR.md` (źródło, autor, licencja, data, SHA-256) |
| Skróty i ustawienia | `Dokumenty\Słuchaj Bażancie\Ustawienia` (`skroty.json`, `ustawienia.json`) |
| Układ paneli | Pamięć programu, osobno dla przestrzeni Compose, Arrange i Mix |

## Biblioteka dźwięków

Około 400 dźwięków wbudowanych (perkusja, 808, syntezatory, efekty, pętle do cięcia) — wszystkie powstają w programie (synteza własna), więc możesz ich używać w bitach na sprzedaż. Szukaj po nazwie, tagu albo po polsku (np. „ciemny 808”, „brudny werbel”), filtruj gatunkiem i charakterem. Znaczek ♪ oznacza dźwięk grający w tonacji projektu. Przy pętlach są przyciski „🔁 Do patternu” (cała pętla w bieżącym patternie, powtarza się razem z nim) i „🔁 Tło”: cała pętla gra w tle od początku do końca utworu (w trybie Utwór), bez cięcia na kawałki.

**Import CC0:** pobierz pliki na licencji CC0 (np. z Freesound z filtrem „Creative Commons 0”), kliknij „Import CC0…”, wpisz adres strony i autora, potwierdź licencję. Program zapisze plik i wpis w rejestrze z sumą SHA-256. Zwykły „Importuj audio…” nadal działa dla Twoich własnych nagrań — pamiętaj, że sample z cudzych płyt wymagają zgody właściciela praw.

## Import bitu i szablony

- **Plik → Nowy…** — zacznij od szablonu z gotowym rytmem (trap 140, drill 142, boom bap 90, lo-fi 80, pop 110, house 124, soul chop 88, minimal 808 75, laid-back abstract 85) albo od pustego projektu.
- **Plik → Importuj bit (MIDI / FL Studio)…** — plik MIDI (.mid) otwiera się jako nowy projekt: perkusja w step sequencerze, melodia i bas jako nuty w piano rollu, tempo i tonacja wykryte automatycznie. Z projektu FL Studio (.flp) przenoszą się tempo, nazwy kanałów i nuty; brzmienia wtyczek FL Studio zastępują podobne dźwięki z biblioteki, a patterny układają się po kolei.
- **Importuj audio…** przy dłuższym nagraniu (np. całym bicie w MP3) wykrywa tempo, tnie nagranie na takty i proponuje ustawienie tempa projektu. Rozdzielenia gotowego MP3 na osobne instrumenty program nie robi.
- **Plik → Kosz projektu** — usunięte dźwięki i patterny (30 ostatnich) do przywrócenia, także po ponownym otwarciu projektu.

## Moje bity i nazwa bitu

- **Nazwa bitu:** kliknij nazwę na górnym pasku (obok „Plik”) i wpisz nową — Enter zapisuje. Ctrl+S przy bicie bez własnej nazwy (nowy albo nazwany automatycznie, np. „Beat 2026-11-28”) najpierw zapyta o nazwę. W oknie zapisu jest też „Zapisz jako kopię”.
- **Moje bity** (zakładka obok Przeglądarki, Plik → Moje bity, Ctrl+O): lista wszystkich zapisanych bitów z tempem, tonacją, długością i znaczkiem 🎤, jeśli jest wokal. ▶ odtwarza początek bitu bez otwierania go. Do tego: Otwórz (albo podwójne kliknięcie), ✎ zmień nazwę, ⧉ zrób kopię, 🗑 usuń. Usunięty bit można od razu cofnąć albo przywrócić później z listy „Ostatnio usunięte” (leży w folderze `Usunięte projekty`). Jest wyszukiwarka i sortowanie.

## Pojedynczy dźwięk na playliście (np. producer tag)

W Playliście kliknij **„🎤 + Dźwięk (np. tag)”** i wybierz plik (WAV, MP3, OGG…). Dźwięk trafia na pędzel — kliknij na playliście w miejscu, gdzie ma zabrzmieć. Zagra raz, w całości, i będzie w eksporcie. Klip przesuwasz przeciągając, prawy brzeg go skraca, prawy przycisk usuwa, Ctrl+D kopiuje dalej. Głośność ustawisz w mikserze (dźwięk ma tam swój pasek). W liście „Pędzel” w grupie „Pojedynczy dźwięk” możesz też wybrać każdy inny dźwięk z projektu (np. crash albo efekt przejścia).

## Skrót z ikoną

Przy pierwszym uruchomieniu przez `start.bat` program sam tworzy skrót **„Słuchaj Bażancie”** z własną ikoną: na pulpicie i w folderze programu. Skrót otwiera program bez czarnego okna, a na pasku zadań widać ikonę programu zamiast Electrona. Skrót możesz przypiąć do paska zadań albo menu Start. Nawet stara ikonka Electrona (atom) otwiera teraz program, a nie puste okno. Jeśli go usuniesz i chcesz odtworzyć, skasuj plik `.skrot-utworzony` w folderze programu i uruchom `start.bat`.

## Gotowe rzeczy i pomoc

- **Gotowe bity:** Plik → Nowy… pokazuje 27 gotowych bitów w 10 gatunkach (trap, drill, boom bap, lo-fi, soul, R&B, pop, elektronika, minimal, laid-back). Każdy ma perkusję, bas, akordy, 8-taktową melodię i ułożony cały utwór. ▶ odtwarza refren przed wyborem. „Zaskocz mnie” losuje gatunek, tonację, akordy i melodię.
- **Gotowe pomysły (F2 albo przycisk „✨ Gotowe”):** melodie, akordy, linie basu/808 i rytmy perkusji do wstawienia jednym kliknięciem, zawsze w tonacji projektu. Wybierasz nastrój (progresję akordów), styl, długość (4 albo 8 taktów) i dźwięk. Zakładka „Cały utwór” układa intro, zwrotki i refreny na playliście.
- **Asystent „Co dalej?”:** pasek pod górnym menu podpowiada następny krok (rytm → bas → akordy → melodia → układ utworu → wokal → eksport) i ma przycisk „zrób to za mnie”. Ukryjesz go krzyżykiem, a włączysz w menu Pomoc.
- **Jak to zrobić? (F3):** lista najczęstszych pytań z krótką odpowiedzią i przyciskiem „Pokaż mi”.
- **Biblioteka:** prawie 900 dźwięków (m.in. pianino, Rhodes, flet, smyczki, trąby, organy, gitara, marimba, nowe stopy, werble, 808 i przeszkadzajki).
- **Wokal:** 16 presetów efektów (rap, drill, R&B, lo-fi, ad-liby, chórki, telefon…) i 12 gotowych ustawień strojenia (od naturalnego po „robota”).

## Voice Studio (nagrywanie wokalu)

Przestrzeń **Vocal** (Ctrl+4) albo zakładka **Voice Studio** w każdym układzie (F10).

- **Nagrywanie:** wybierz mikrofon, kliknij „Włącz mikrofon”, ustaw Gain tak, żeby wskaźnik przy najgłośniejszym śpiewie dochodził do żółtego. Czerwony przycisk (albo R) nagrywa. „Z bitem” — nagrywasz do bitu od początku utworu (koniecznie w słuchawkach); program sam wyrównuje opóźnienie, a jeśli głos jest lekko przesunięty, popraw „Korektę (ms)”. Bez „Z bitem” nagrywasz sam głos od kursora. Jeśli Windows blokuje mikrofon: Ustawienia → Prywatność → Mikrofon → zezwól aplikacjom klasycznym.
- **Edycja fali:** kliknięcie ustawia kursor, przeciąganie klipu przesuwa go, krawędzie przycinają, kropki u góry to wyciszenia (fade). S dzieli klip w miejscu kursora, Delete usuwa, Ctrl + kółko przybliża. Wszystko cofa Ctrl+Z.
- **Odszumianie i bramka:** usuwa stały szum tła i ścisza oddechy między frazami.
- **Automatyczne strojenie:** tonacja i skala (przycisk „Z projektu” bierze tonację bitu), szybkość (0 = efekt „robota”), humanize, formant (barwa) i transpozycja.
- **Rack efektów:** EQ, Compressor, De-esser, Delay, Reverb oraz efekty kreatywne: **Przester** (od ciepła po krzyk), **Filtr** (telefon, megafon, „spod wody”), **Lo-fi** (mniej bitów, brudny cyfrowy dźwięk), **Chorus**, **Dubel** (głos na lewo i prawo) i **Phaser**. Włączasz przełącznikiem, kolejność zmieniasz strzałkami. 24 presety, m.in. Trap Tune, Drill, Szeroki, Rozmarzony, Kaseta, Przesterowany krzyk, Megafon, Spod wody, Psychodela, Brudny robot. Na końcu Limiter, który pilnuje, żeby nic nie przesterowało.
- **A/B:** przełącza w trakcie słuchania między wokalem z obróbką (A) a surowym nagraniem (B).
- **Eksport:** WAV 24-bit (najlepsza jakość) albo OGG (mały plik), sam wokal albo „Razem z bitem”. MP3 nie ma — koder MP3 wymagałby biblioteki na licencji, której projekt nie dopuszcza.
- Nagrania zapisują się razem z projektem (w folderze projektu, w `samples\`).

## Samouczek (Centrum nauki)

**Pomoc → Centrum nauki** ma 8 lekcji: Wycieczka po programie, Pierwszy bit (ok. 15 minut, od perkusji do eksportu), Dźwięki i mikser, Melodie i piano roll, Układanie utworu, Voice Studio (wokal i wszystkie efekty), Wygląd i skróty, Moje bity i eksport. Przy każdej lekcji widać postęp (✓ ukończona albo „przerwana na kroku…”).

- Ty klikasz, program sprawdza i sam przechodzi dalej. Utkniesz — **„✨ Zrób to za mnie”** wykona krok i błyśnie tam, gdzie kliknął.
- Przycisk **„–”** zwija okienko lekcji do małego paska w rogu — cały program jest wtedy dostępny bez przyciemnienia.
- Każda lekcja działa w osobnym projekcie ćwiczebnym, więc Twój bit jest bezpieczny (lekcja „Wygląd” zmienia tylko wygląd). „Przerwij” wraca do Twojego projektu, a lekcję wznowisz z Centrum nauki. Najedź myszą na angielskie słowo (Kick, Swing, Reverb…), żeby zobaczyć jego wyjaśnienie po polsku.

## Podpowiedzi przy pracy

**Język:** program jest po polsku albo po angielsku — przełącznik w Ustawieniach (na górze) i w menu Pomoc. Po zmianie okno uruchamia się od nowa, bit zostaje zapisany.

**Okienka po swojemu:** każde okienko złapiesz za kartę (nazwę) i przeciągniesz w inne miejsce — podświetlenie pokazuje, gdzie wyląduje. Cienką linię między okienkami przeciągasz, żeby zmienić ich wielkość. W rogu każdego okienka: „⧉” wyjmuje je jako pływające (przesuwasz je i zmieniasz rozmiar za brzegi; „⊟” przypina z powrotem), „⤢” powiększa na cały ekran. Układ zapamiętuje się osobno dla każdej przestrzeni (Compose, Arrange, Mix, Vocal); „Reset widoku” przywraca domyślny.

**Klipy bez przerwy:** dwa (lub więcej) klipy tego samego dźwięku położone tuż obok siebie na playliście grają jak jeden: dźwięk leci dalej bez przerwy i bez kliknięcia na łączeniu (najprościej: zaznacz klip i Ctrl+D). Wbudowane pętle są tak zrobione, że ich koniec płynnie przechodzi w początek.

**Płynne przejścia na playliście:** kliknij klip (np. początek refrenu), wybierz „✨ Przejście” i długość (od 1 uderzenia do 4 taktów). Do wyboru: pojawianie się od ciszy, wyciszenie, otwieranie filtra, zamulenie przed wejściem, cisza tuż przed wejściem (stop) i przyciszenie na zmianę części. Przejście trafia na linię automatyzacji mastera (głośność albo nowy filtr całego bitu), więc możesz je potem poprawić myszką. Cofniesz Ctrl+Z.

W rogu paneli (sekwencer, piano roll, playlista, mikser, przeglądarka, Voice Studio) pojawiają się krótkie podpowiedzi „co teraz zrobić”, dobrane do tego, co już masz w bicie (np. pusty sekwencer → „kliknij kratki Kick”, jest perkusja → „narysuj bas 808”). „Rozumiem” pokazuje następną, × chowa na chwilę. Wyłączysz je (albo pokażesz od nowa) w menu **Pomoc**. Podczas lekcji są ukryte.

## Wygląd

Ustawienia → Wygląd: gotowe motywy (Graphite, Flat, Glass), **10 palet kolorów** jednym kliknięciem, **🎲 Losuj wygląd**, **↺ Przywróć fabryczny** (duże zmiany można cofnąć), ilość animacji (wyłączone / delikatne / zwykłe / żywe) i ich tempo, poświata włączonych kratek, czcionka (8 czcionek z Windows), tło (z motywu, jednolite albo ruchoma **zorza**), krycie paneli, kształt kratek (kwadraty, zaokrąglone, kółka), gęstość, zaokrąglenia, rozmiar tekstu i rozmycie. Wszystko zapisuje się jako Twój własny motyw w `Dokumenty\Słuchaj Bażancie\Motywy`.

## Skróty

Większość skrótów zmienisz w Ustawienia → Skróty. Poniżej domyślne.

| Klawisz | Co robi |
| --- | --- |
| Spacja | Odtwarzaj / zatrzymaj |
| Ctrl+Z | Cofnij |
| Ctrl+Y lub Ctrl+Shift+Z | Ponów |
| Ctrl+K | Paleta poleceń (wpisz, co chcesz zrobić) |
| F1 | Słowniczek pojęć |
| F2 / F3 | Gotowe pomysły / Jak to zrobić? |
| Ctrl+1 / 2 / 3 / 4 | Przestrzeń Compose / Arrange / Mix / Vocal |
| F5 / F6 / F7 / F8 / F9 / F10 | Playlista / step sequencer / piano roll / przeglądarka / mixer / Voice Studio |
| Ctrl+L | Przełącz Pattern / Utwór |
| Ctrl+, | Ustawienia (motyw i skróty) |
| Ctrl+S | Zapisz projekt |
| Ctrl+O | Otwórz projekt |
| Ctrl+E | Eksport do WAV |
| Podwójne kliknięcie pokrętła | Wartość domyślna |
| Shift + przeciąganie pokrętła | Precyzyjne ustawianie |
| Z S X D C V G B H N J M | Granie na klawiaturze jak na pianinie (dolny rząd) |
| Q 2 W 3 E R 5 T 6 Y 7 U | Granie oktawę wyżej (górny rząd) |
| − / = | Oktawa niżej / wyżej |
| W piano rollu: prawy przycisk | Usuń nutę |
| W piano rollu: Shift + przeciąganie | Zaznacz kilka nut |
| W piano rollu: Delete | Usuń zaznaczone nuty |
| W piano rollu: Ctrl + kółko myszy | Przybliż / oddal |
| Playlista: kliknięcie w pustym miejscu | Postaw pattern (wybrany w „Pędzel”) |
| Playlista: prawy przycisk | Usuń klip albo punkt automatyzacji |
| Playlista: Ctrl+D | Kopia zaznaczonego klipu zaraz za nim |
| Playlista: podwójne kliknięcie klipu | Edytuj ten pattern |
| Playlista: Ctrl + kółko myszy | Przybliż / oddal |
| Mikser: podwójne kliknięcie suwaka | Głośność domyślna |
| Voice Studio (kliknij falę): R / S / Delete / Spacja / Home | Nagrywaj / podziel / usuń klip / odtwarzaj wokal / na początek |
| Mikser: przycisk „Pełny ekran” | Powiększa mikser na całe okno |

## Kopia zapasowa

Skopiuj cały ten folder na pendrive lub dysk w chmurze. Folderów `node_modules`, `dist` i `dist-electron` nie musisz kopiować, bo `install.bat` odtworzy je sam.

## Pliki w folderze

- `PROGRESS.md`: dziennik postępu prac (dla Claude).
- `SECURITY_REPORT.md`: wynik kontroli bezpieczeństwa, tworzony przy instalacji.
- `THIRD_PARTY_LICENSES.md`: licencje użytych bibliotek, tworzone przy instalacji.

## Licencja

Wszelkie prawa zastrzeżone, szczegóły w pliku [LICENSE](LICENSE). Bity i utwory zrobione w programie należą do Ciebie.


## Wydanie dla innych (instalator)

Program jest darmowy dla innych (licencja w pliku `LICENSE`, punkt 3a: wolno instalować i używać, także do bitów na sprzedaż; nie wolno rozpowszechniać ani przerabiać — zamiast pliku podaje się link do oficjalnej strony pobierania).

1. Kliknij dwa razy **`zbuduj-instalator.bat`**. Po kilku minutach otworzy się folder `release` z plikiem **`Sluchaj-Bazancie-Setup-<wersja>.exe`**.
2. Ten jeden plik wrzucasz na stronę wydań (GitHub Releases). Inni pobierają go, klikają dwa razy → Dalej → Zainstaluj; program dostaje ikonę na pulpicie i w menu Start. Nie potrzebują Node.js.
3. Instalator nie jest podpisany certyfikatem, więc Windows przy pierwszym uruchomieniu pokaże „System Windows ochronił ten komputer” → „Więcej informacji” → „Uruchom mimo to”. Podpis kosztuje (certyfikat do podpisywania kodu) i można go dodać później.
4. Nowa wersja: zmień numer `version` w `package.json`, zbuduj instalator jeszcze raz i dodaj nowe wydanie. Program sam się nie aktualizuje i nie łączy z internetem — użytkownik pobiera nową wersję ręcznie.

Bity i projekty użytkowników są w ich folderze Dokumenty\Słuchaj Bażancie i nie trafiają do instalatora.

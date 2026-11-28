# Słuchaj Bażancie — manual

A guide to every feature. For a short introduction see the [README](../README.md). A Polish version is in [INSTRUKCJA-PL.md](INSTRUKCJA-PL.md).

## Where things are stored

Folder names inside Documents are always in Polish, whatever the interface language.

| What | Where |
| --- | --- |
| The app | The folder chosen during installation (default `%LOCALAPPDATA%\Programs\Słuchaj Bażancie`) |
| Window layout, imported audio samples | App storage in `%APPDATA%\Słuchaj Bażancie` |
| Projects | `Documents\Słuchaj Bażancie\Projekty\<name>` — project file, copies of samples and the last 50 versions. Autosaves every 30 seconds |
| WAV export | `Documents\Słuchaj Bażancie\Eksport` by default (you choose the location when saving) |
| Themes | Built-in: Graphite, Flat, Glass. Your own: `Documents\Słuchaj Bażancie\Motywy` (JSON files; edits show up in the app immediately) |
| CC0 library | `Documents\Słuchaj Bażancie\Biblioteka` — CC0 files plus `rejestr.json` and `REJESTR.md` (source, author, licence, date, SHA-256) |
| Shortcuts and settings | `Documents\Słuchaj Bażancie\Ustawienia` |

## Sound library

Almost 900 built-in sounds (drums, 808s, synths, effects, loops for chopping). All of them are synthesized by the app, so you can use them in beats you sell. Search by name or tag, and filter by genre and character. ♪ marks sounds that play in the project key.

Loops have two extra buttons: **🔁 To pattern** puts the whole loop into the current pattern, and **🔁 Background** lays it across the entire song on the playlist.

**CC0 import:** download CC0-licensed files (e.g. from Freesound with the "Creative Commons 0" filter), click "Import CC0…", enter the page address and author and confirm the licence. The app stores the file and a register entry with its SHA-256 checksum. "Import audio…" still works for your own recordings — samples from other people's records need the rights holder's permission.

## Templates and import

- **File → New…** shows 27 ready-made beats in 10 genres (trap, drill, boom bap, lo-fi, soul, R&B, pop, electronic, minimal, laid-back). Each has drums, bass, chords, an 8-bar melody and a full arrangement. ▶ previews the chorus. "Surprise me" picks a random genre, key, chords and melody. You can also start from an empty project.
- **File → Import beat (MIDI / FL Studio)…** — a MIDI file opens as a new project: drums in the step sequencer, melody and bass as piano roll notes, tempo and key detected automatically. From FL Studio projects (.flp) the tempo, channel names and notes come across; plugin sounds are replaced with similar ones from the library.
- **Import audio…** on a longer recording detects the tempo, slices it into bars and offers to set the project tempo. It does not separate a finished mix into instruments.
- **File → Project trash** keeps the last 30 deleted sounds and patterns, even after reopening the project.

## My beats

- **Beat name:** click the name in the top bar (next to "File") and type a new one. Ctrl+S on a beat without a name of its own asks for one first. The save dialog also has "Save as copy".
- **My beats** (tab next to the Browser, File → My beats, Ctrl+O) lists every saved beat with tempo, key, length and a 🎤 mark if it has vocals. ▶ plays the start of a beat without opening it. Open, rename, copy or delete — deleted beats can be restored from "Recently deleted".

## Playlist

- Pick a pattern in **Brush** and click empty spots on the tracks. Drag clips to move them, drag the right edge to lengthen, right-click to delete, Ctrl+D to copy a clip right after itself.
- **🎤 + Sound** loads a single audio file (e.g. a producer tag) that plays once wherever you place it. The Brush list can also place any other sound from the project.
- **Seamless clips:** two or more clips of the same sound placed edge to edge play as one continuous sound, with no gap or click at the join. Built-in loops are made so their end flows into their start.
- **✨ Transition:** select a clip (e.g. the start of the chorus), choose a transition and a length from one beat to four bars: fade in, fade out, filter opening, muffle before the drop, stop right before the drop, or a volume dip. Transitions are drawn on the master automation lane (volume or a whole-beat filter), so you can adjust them with the mouse.
- **+ Automation** adds lanes for volume, pan, filter, reverb and delay of any sound, or master volume and filter.

## Ready-made help

- **Ideas (F2 or "✨ Ideas")** — melodies, chords, bass/808 lines and drum grooves inserted with one click, always in the project key. Choose a mood (chord progression), style, length and sound. The "Whole song" tab lays out intro, verses and choruses on the playlist.
- **"What next?" assistant** — the bar under the top menu suggests the next step (rhythm → bass → chords → melody → arrangement → vocals → export) and has a "do it for me" button. Hide it with ×; turn it back on in Help.
- **How do I…? (F3)** — common questions with short answers and a "Show me" button.
- **Tips while working** — short hints in the corner of each panel, based on what your beat already has. "Got it" shows the next one; turn them off or reset them in Help.

## Voice Studio

The **Vocal** workspace (Ctrl+4) or the **Voice Studio** tab in any layout (F10).

- **Recording:** pick a microphone, click "Turn on microphone" and set Gain so your loudest singing reaches yellow. The red button (or R) records. With "With beat" on you record along with the song from the start (use headphones); the app compensates latency, and "Offset (ms)" fine-tunes it. If Windows blocks the microphone: Settings → Privacy → Microphone → allow desktop apps.
- **Waveform editing:** click to set the cursor, drag clips to move them, drag edges to trim, the dots at the top are fades. S splits at the cursor, Delete removes, Ctrl + wheel zooms. Everything can be undone.
- **Noise reduction and gate** remove steady background noise and breaths between phrases.
- **Pitch correction:** key and scale ("From project" takes the beat's key), speed (0 = the robotic effect), humanize, formant and transpose. 12 tuning presets.
- **Effects rack:** EQ, compressor, de-esser, delay, reverb and creative effects — distortion, filter (phone, megaphone, underwater), lo-fi, chorus, double and phaser. Toggle each with its switch and reorder with the arrows. 24 presets. A limiter at the end keeps the vocal from clipping.
- **A/B** switches between the processed vocal and the raw recording while listening.
- **Export:** 24-bit WAV or a small OGG file, vocals alone or together with the beat. Recordings are saved inside the project folder.

## Lessons

**Help → Learning Center** has 8 lessons: Tour of the app, First beat (about 15 minutes, from drums to export), Sounds and mixer, Melodies and piano roll, Arranging a song, Voice Studio, Looks and shortcuts, My beats and export. Progress is shown for each.

- You do the clicking; the app checks each step and moves on. Stuck? **✨ Do it for me** performs the step and highlights where it clicked.
- **–** collapses the lesson box to a small bar so the whole app is usable.
- Each lesson runs in a separate practice project, so your own beats stay safe. Hover over a music term (Kick, Swing, Reverb…) to see its explanation.

## Look and layout

- **Settings → Look:** built-in themes (Graphite, Flat, Glass), 10 colour palettes, 🎲 Random look, ↺ Restore factory (big changes can be undone), amount and speed of animation, accent glow, 8 fonts, background (theme, solid or a moving aurora), panel opacity, step shape, density, rounded corners, text size and blur.
- **Windows:** drag any window by its tab to move it — a highlight shows where it will land. Drag the thin line between windows to resize. In each window's corner, ⧉ makes it a floating window (⊟ docks it back) and ⤢ maximizes it. Each workspace remembers its own layout; "Reset layout" restores the default.
- **Language:** English or Polish, in Settings and in the Help menu. The window restarts after switching; your beat is saved.

## Keyboard shortcuts

Most shortcuts can be changed in Settings → Shortcuts. Defaults:

| Key | Action |
| --- | --- |
| Space | Play / stop |
| Ctrl+Z | Undo |
| Ctrl+Y or Ctrl+Shift+Z | Redo |
| Ctrl+K | Command palette |
| F1 | Glossary |
| F2 / F3 | Ideas / How do I…? |
| Ctrl+1 / 2 / 3 / 4 | Compose / Arrange / Mix / Vocal workspace |
| F5 / F6 / F7 / F8 / F9 / F10 | Playlist / step sequencer / piano roll / browser / mixer / Voice Studio |
| Ctrl+L | Switch Pattern / Song |
| Ctrl+, | Settings |
| Ctrl+S | Save project |
| Ctrl+O | Open project |
| Ctrl+E | Export to WAV |
| Double-click a knob | Default value |
| Shift + drag a knob | Fine adjustment |
| Z S X D C V G B H N J M | Play like a piano (bottom row) |
| Q 2 W 3 E R 5 T 6 Y 7 U | One octave higher (top row) |
| − / = | Octave down / up |
| Piano roll: right-click | Delete note |
| Piano roll: Shift + drag | Select several notes |
| Piano roll: Delete | Delete selected notes |
| Piano roll / playlist: Ctrl + wheel | Zoom |
| Playlist: click an empty spot | Place the pattern from the Brush |
| Playlist: right-click | Delete a clip or automation point |
| Playlist: Ctrl+D | Copy the selected clip right after itself |
| Playlist: double-click a clip | Edit that pattern |
| Mixer: double-click a fader | Default volume |
| Voice Studio (click the waveform): R / S / Delete / Space / Home | Record / split / delete clip / play vocals / go to start |

## Backup

All your beats, themes and settings are in `Documents\Słuchaj Bażancie`. Copy that folder to a USB stick or cloud storage.

## License

The app is free to use; see [LICENSE](../LICENSE). Beats and songs you make with it belong to you.

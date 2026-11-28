<p align="center"><img src="assets/logo.png" alt="Pheasant" width="420"></p>

# Pheasant

A free beat-making app for Windows. Step sequencer, piano roll, playlist, mixer and vocal recording in one window, with built-in lessons for people who have never made music before. It works offline and needs no account.

![Pheasant — playlist and step sequencer](docs/screenshot.png)

<p>
  <img src="docs/screenshot-mixer.png" alt="Mixer" width="49%">
  <img src="docs/screenshot-voice.png" alt="Voice Studio" width="49%">
</p>

## Download

Get the latest installer from [Releases](../../releases/latest). Download `Pheasant-Setup-<version>.exe`, run it and follow the steps.

The installer isn't code-signed, so on first launch Windows may show "Windows protected your PC". Click "More info", then "Run anyway".

**Requirements:** Windows 10 or 11, 64-bit.

The interface is available in English and Polish (Settings → Language).

## Features

- **Drums and melodies** — step sequencer for rhythms, piano roll with scale lock and one-click chords, 808 glide, hi-hat rolls, swing.
- **Arrangement** — playlist with patterns, single sounds (e.g. a producer tag), automation and ready-made transitions.
- **Mixer** — channels with EQ, compression and saturation, group buses, reverb and delay, master with limiter and LUFS meter.
- **Vocals** — microphone recording, waveform editing, pitch correction, noise reduction and 20+ effect presets.
- **Sounds** — almost 900 sounds synthesized by the app, free to use in beats you sell, plus import of your own samples and CC0 files.
- **Starting points** — 27 ready-made beats in 10 genres and a generator for melodies, chords, bass lines and drum grooves that fit the key.
- **Learning** — 8 step-by-step lessons with a "Do it for me" button, contextual tips and a glossary.
- **Export** — 24-bit WAV of the whole song, a seamless loop or separate stems.
- **Your way** — themes, colour palettes, animations, custom shortcuts and freely rearrangeable windows.
- **Import** — MIDI files and FL Studio projects (.flp).

Full feature guide and keyboard shortcuts: [docs/MANUAL.md](docs/MANUAL.md).

## Your beats

Projects save automatically to `Documents\Pheasant`. Beats you make belong to you — you can publish and sell them. Samples taken from other people's recordings are your responsibility and need the rights holder's permission before you sell a beat that uses them.

## Building from source

See [docs/BUILDING.md](docs/BUILDING.md). The app is written in TypeScript (Electron, React, Web Audio); the synthesizers, effects and audio engine are written from scratch.

## License

Free to download, install and use, including for making music you sell. Redistribution and modification are not allowed — share a link to this page instead of the file. Full text: [LICENSE](LICENSE).

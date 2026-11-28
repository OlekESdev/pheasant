# Building from source

## Requirements

- Windows 10 or 11 (64-bit)
- [Node.js](https://nodejs.org) LTS (22.12 or newer)

## First run

1. Install Node.js LTS.
2. Double-click `install.bat` and wait for "Gotowe!" (done). It installs dependencies with install scripts disabled, downloads Electron and writes `SECURITY_REPORT.md` and `THIRD_PARTY_LICENSES.md`.
3. Double-click `start.bat`. The app builds and opens.

## Everyday use

Double-click `start.bat`, or the "Słuchaj Bażancie" shortcut it creates on the desktop on first run. The shortcut starts the app without a console window. To recreate it, delete `.skrot-utworzony` and run `start.bat`.

## Installer

1. Double-click `zbuduj-instalator.bat` (or run `npm install`, then `npm run dist`).
2. After a few minutes `release\Sluchaj-Bazancie-Setup-<version>.exe` appears. Attach that file to a GitHub release.
3. The installer is not code-signed, so Windows SmartScreen shows a warning on first launch ("More info" → "Run anyway").
4. For a new version, bump `version` in `package.json`, build again and publish a new release. The app never updates itself or connects to the internet.

## Tests and reports

- `npm test` — tests (Vitest)
- `npm run typecheck` — type checking
- `npm run report:security` — `npm audit` and package signatures → `SECURITY_REPORT.md`
- `npm run report:licenses` — licences of all dependencies → `THIRD_PARTY_LICENSES.md` (allowed: MIT, Apache-2.0, BSD, ISC; build-tool exceptions in `license-exceptions.json`)

## Project layout

| Folder | Contents |
| --- | --- |
| `electron/` | Main process: window, file storage, security |
| `src/engine/` | Transport, note scheduling, audio engine |
| `src/instruments/` | Drum and 808 synths, melodic synth, sampler, loop generator |
| `src/mixer/` | Channels, groups, effects, master, LUFS |
| `src/voice/` | Voice Studio: recording, pitch correction, vocal effects |
| `src/project/` | Project model, undo/redo, saving, validation |
| `src/library/` | Sound library, templates, idea generator |
| `src/ui/` | User interface |
| `src/theme/` | Themes and appearance |
| `src/tutorial/` | Lessons |
| `src/locale/` | UI text (`pl.ts`, `en.ts`) |

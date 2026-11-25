import { importBeatFile } from '../../import/importBeat';
import { pl } from '../../locale/pl';
import { pickFile, showNotice } from './dialogs';

export async function importBeatCommand(): Promise<void> {
  const file = await pickFile('.mid,.midi,.flp');
  if (!file) return;
  try {
    const summary = await importBeatFile(file);
    showNotice(pl.file.importBeat.replace('…', ''), pl.importBeat.done(summary));
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    showNotice(pl.file.importBeat.replace('…', ''), msg === 'brak nut' ? pl.importBeat.noNotes : msg === 'za duży plik' ? pl.importBeat.tooBig : pl.importBeat.failed);
  }
}

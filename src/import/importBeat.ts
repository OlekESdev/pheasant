import { openImported } from '../project/files';
import { parseFlp, isFlp } from './flp';
import { isMidi, parseMidi } from './midi';
import { songToProject } from './toProject';

export const MAX_BEAT_FILE = 20 * 1024 * 1024;

export interface ImportSummary {
  name: string;
  bpm: number;
  channels: number;
  patterns: number;
  source: 'midi' | 'flp';
}

/** Plik MIDI albo projekt FL Studio → nowy projekt w programie. */
export async function importBeatFile(file: File): Promise<ImportSummary> {
  if (file.size > MAX_BEAT_FILE) throw new Error('za duży plik');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const source = isMidi(bytes) ? 'midi' : isFlp(bytes) ? 'flp' : null;
  if (!source) throw new Error('nieznany format');
  const song = source === 'midi' ? parseMidi(bytes, file.name) : parseFlp(bytes, file.name);
  if (!song.tracks.some((t) => t.notes.length)) throw new Error('brak nut');
  const doc = songToProject(song);
  await openImported(doc);
  return { name: doc.name, bpm: doc.bpm, channels: doc.channels.length, patterns: doc.patterns.length, source };
}

/** Diagnostyka (testy automatyczne): import bez okna wyboru pliku. */
(globalThis as unknown as { __sbImportBeat?: unknown }).__sbImportBeat = (bytes: Uint8Array, name: string) => importBeatFile(new File([bytes as BlobPart], name));

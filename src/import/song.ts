// Wspólny format pośredni dla importu MIDI i FL Studio: same nuty i tempo, bez brzmień.

export interface ImportedNote {
  /** Początek w tickach źródła. */
  tick: number;
  /** Długość w tickach źródła. */
  dur: number;
  pitch: number;
  /** 1…127 */
  vel: number;
}

export interface ImportedTrack {
  name: string;
  /** Perkusja (MIDI kanał 10 albo kanał FL rozpoznany po nazwie). */
  drum: boolean;
  /** Perkusja w układzie General MIDI (wysokość nuty = rodzaj bębna: 36 kick, 38 snare, 42 hi-hat…). */
  gm?: boolean;
  /** Program General MIDI (0…127), jeśli znany. */
  program?: number;
  notes: ImportedNote[];
}

export interface ImportedSong {
  name: string;
  bpm: number;
  /** Ticki na ćwierćnutę. */
  ppq: number;
  tracks: ImportedTrack[];
}

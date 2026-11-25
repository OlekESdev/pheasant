import { findPreset } from '../library/presets';
import { defaultMixer } from '../mixer/defaults';
import { makeChannel } from '../project/commands';
import { MAX_SONG_STEPS, MAX_STEPS, MAX_TRACKS, TICKS_PER_STEP, type Channel, type Clip, type Note, type Pattern, type PatternLength, type ProjectDoc } from '../project/types';
import type { ImportedNote, ImportedSong, ImportedTrack } from './song';

// Zamiana zaimportowanych nut (MIDI / FL Studio) na projekt: perkusja → kratki step sequencera,
// melodia i bas → nuty w piano rollu, dłuższe utwory → kolejne patterny po 4 takty ułożone na playliście.

const MAX_CHANNELS = 24;
const STEPS_PER_PATTERN = MAX_STEPS; // 4 takty

/** Perkusja General MIDI → preset z naszej biblioteki. */
export function drumPresetFor(pitch: number): { preset: string; name: string } {
  if (pitch === 35 || pitch === 36) return { preset: 'kick-trap-punch', name: 'Kick' };
  if (pitch === 38 || pitch === 40) return { preset: 'snare-trap-crack', name: 'Snare' };
  if (pitch === 39) return { preset: 'clap-trap', name: 'Clap' };
  if (pitch === 37) return { preset: 'perc-rim', name: 'Rimshot' };
  if (pitch === 42 || pitch === 44) return { preset: 'hat-trap-closed', name: 'Hi-hat' };
  if (pitch === 46) return { preset: 'openhat-trap', name: 'Open Hat' };
  if (pitch === 49 || pitch === 57 || pitch === 52 || pitch === 55) return { preset: 'openhat-long', name: 'Crash' };
  if (pitch === 51 || pitch === 53 || pitch === 59) return { preset: 'hat-crisp', name: 'Ride' };
  if ([41, 43, 45, 47, 48, 50].includes(pitch)) return { preset: 'perc-tom-low', name: 'Tom' };
  return { preset: 'perc-conga', name: 'Perc' };
}

/** Kanał perkusji FL Studio (po nazwie) → preset. */
export function drumPresetForName(name: string): string {
  const s = name.toLowerCase();
  if (/kick|\bbd\b|stopa/.test(s)) return 'kick-trap-punch';
  if (/clap|snap/.test(s)) return 'clap-trap';
  if (/snare|\bsd\b|werbel/.test(s)) return 'snare-trap-crack';
  if (/open|\boh\b|crash|cymbal|ride/.test(s)) return 'openhat-trap';
  if (/hat|\bhh\b|shaker/.test(s)) return 'hat-trap-closed';
  if (/rim/.test(s)) return 'perc-rim';
  if (/tom/.test(s)) return 'perc-tom-low';
  return 'perc-conga';
}

/** Melodia: preset po programie General MIDI, nazwie ścieżki i wysokości nut. */
export function melodicPresetFor(t: ImportedTrack): string {
  const name = t.name.toLowerCase();
  const avg = t.notes.reduce((s, n) => s + n.pitch, 0) / Math.max(1, t.notes.length);
  if (/808/.test(name) || (avg < 45 && !/pad|string|choir/.test(name))) return '808-trap-long';
  if (/bass|bas\b/.test(name)) return 'syn-bass';
  if (/choir|chór|vox|voice|aah/.test(name)) return 'syn-choir';
  if (/pad|string|smycz/.test(name)) return 'syn-pad-warm';
  if (/bell|dzwon|glock|celest/.test(name)) return 'syn-bell';
  if (/lead|saw/.test(name)) return 'syn-lead';
  if (/pluck|harp|guitar|gitar/.test(name)) return 'syn-pluck';
  if (/piano|keys|rhodes|epiano|organ|pianino/.test(name)) return 'syn-soul-keys';
  const p = t.program;
  if (p !== undefined) {
    if (p >= 32 && p <= 39) return avg < 48 ? '808-trap-long' : 'syn-bass';
    if ((p >= 40 && p <= 51) || (p >= 88 && p <= 95)) return 'syn-pad-warm';
    if (p >= 52 && p <= 54) return 'syn-choir';
    if (p >= 8 && p <= 15) return 'syn-bell';
    if (p >= 80 && p <= 87) return 'syn-lead';
    if (p >= 24 && p <= 31) return 'syn-pluck';
  }
  return 'syn-soul-keys';
}

interface Lane {
  channel: Channel;
  /** Kratki (perkusja) albo nuty (melodia). */
  mode: 'steps' | 'notes';
  notes: ImportedNote[];
  /** Dla perkusji z MIDI: które wysokości trafiają do tego kanału. */
  pitches?: Set<number>;
}

function channelFor(preset: string, name: string, index: number): Channel {
  const p = findPreset(preset) ?? findPreset('syn-soul-keys')!;
  return makeChannel({ name: name.slice(0, 40), kind: p.kind, params: p.params, seed: p.seed, note: p.kind === 'bass808' ? 29 : 60, tags: p.tags, ...(p.volume !== undefined ? { volume: p.volume } : {}) }, index, `ch-${index + 1}`);
}

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/** Tonacja z nut melodii (profile Krumhansla); perkusja jest pomijana. */
export function detectKey(tracks: readonly ImportedTrack[]): { root: number; mode: 'major' | 'minor' } {
  const hist = new Array<number>(12).fill(0);
  for (const t of tracks) if (!t.drum) for (const n of t.notes) hist[n.pitch % 12]! += Math.min(n.dur, 4 * 96) + 1;
  const total = hist.reduce((a, b) => a + b, 0);
  if (!total) return { root: 0, mode: 'minor' };
  const corr = (profile: number[], root: number) => {
    const mx = hist.reduce((a, b) => a + b, 0) / 12;
    const my = profile.reduce((a, b) => a + b, 0) / 12;
    let num = 0;
    let dx = 0;
    let dy = 0;
    for (let i = 0; i < 12; i++) {
      const x = hist[(i + root) % 12]! - mx;
      const y = profile[i]! - my;
      num += x * y;
      dx += x * x;
      dy += y * y;
    }
    return num / Math.sqrt(dx * dy || 1);
  };
  let best = { root: 0, mode: 'minor' as 'major' | 'minor', score: -Infinity };
  for (let r = 0; r < 12; r++) {
    for (const [mode, prof] of [['minor', MINOR], ['major', MAJOR]] as const) {
      const sc = corr(prof, r);
      if (sc > best.score) best = { root: r, mode, score: sc };
    }
  }
  return { root: best.root, mode: best.mode };
}

export function songToProject(song: ImportedSong): ProjectDoc {
  const stepTicks = song.ppq / 4;
  const toOurTicks = (t: number) => Math.round((t * TICKS_PER_STEP) / stepTicks);
  const lanes: Lane[] = [];

  for (const t of song.tracks) {
    if (!t.notes.length) continue;
    // MIDI: jedna ścieżka perkusji → osobny kanał dla każdego rodzaju bębna
    if (t.drum && t.gm) {
      const groups = new Map<string, Lane>();
      for (const n of t.notes) {
        const d = drumPresetFor(n.pitch);
        let lane = groups.get(d.preset);
        if (!lane) {
          lane = { channel: channelFor(d.preset, d.name, lanes.length + groups.size), mode: 'steps', notes: [], pitches: new Set() };
          groups.set(d.preset, lane);
        }
        lane.notes.push(n);
        lane.pitches!.add(n.pitch);
      }
      lanes.push(...[...groups.values()].sort((a, b) => Math.min(...a.pitches!) - Math.min(...b.pitches!)));
    } else if (t.drum) {
      lanes.push({ channel: channelFor(drumPresetForName(t.name), t.name, lanes.length), mode: 'steps', notes: t.notes });
    } else {
      lanes.push({ channel: channelFor(melodicPresetFor(t), t.name, lanes.length), mode: 'notes', notes: t.notes });
    }
  }
  const used = lanes.slice(0, MAX_CHANNELS).map((l, i) => ({ ...l, channel: { ...l.channel, id: `ch-${i + 1}`, color: i % 8 } }));
  const channels = used.map((l) => l.channel);

  // długość utworu w krokach (zaokrąglona do taktu), najwyżej tyle, ile mieści playlista
  const endTick = Math.max(0, ...used.flatMap((l) => l.notes.map((n) => n.tick + (l.mode === 'notes' ? n.dur : 1))));
  const totalSteps = Math.min(MAX_SONG_STEPS, Math.max(16, Math.ceil(endTick / stepTicks / 16) * 16));
  const chunks = Math.max(1, Math.ceil(totalSteps / STEPS_PER_PATTERN));
  const patternLen: PatternLength = totalSteps <= 16 ? 16 : totalSteps <= 32 ? 32 : 64;

  const patterns: Pattern[] = [];
  const clips: Clip[] = [];
  const signatures = new Map<string, string>();
  for (let c = 0; c < chunks; c++) {
    const from = c * STEPS_PER_PATTERN;
    const steps: Record<string, number[]> = {};
    const notes: Record<string, Note[]> = {};
    for (const l of used) {
      const s = new Array<number>(MAX_STEPS).fill(0);
      const ns: Note[] = [];
      for (const n of l.notes) {
        const step = Math.round(n.tick / stepTicks) - from;
        if (l.mode === 'steps') {
          if (step >= 0 && step < MAX_STEPS) s[step] = Math.max(s[step]!, Math.max(1, Math.min(127, n.vel)));
        } else {
          const start = toOurTicks(n.tick) - from * TICKS_PER_STEP;
          if (start < 0 || start >= MAX_STEPS * TICKS_PER_STEP) continue;
          ns.push({ id: `n${c}-${ns.length}`, pitch: Math.max(0, Math.min(127, n.pitch)), start, length: Math.max(1, Math.min(MAX_STEPS * TICKS_PER_STEP - start, toOurTicks(n.dur))), velocity: Math.max(1, Math.min(127, n.vel)) });
        }
      }
      steps[l.channel.id] = s;
      notes[l.channel.id] = ns;
    }
    const sig = JSON.stringify([steps, Object.fromEntries(Object.entries(notes).map(([k, v]) => [k, v.map((n) => [n.pitch, n.start, n.length, n.velocity])]))]);
    let patternId = signatures.get(sig);
    if (!patternId) {
      patternId = `pat-${patterns.length + 1}`;
      signatures.set(sig, patternId);
      patterns.push({ id: patternId, name: `Pattern ${patterns.length + 1}`, length: patternLen, steps, notes });
    }
    const len = Math.min(STEPS_PER_PATTERN, totalSteps - from);
    if (len > 0) clips.push({ id: `clip-${c + 1}`, patternId, track: 0, start: from, length: patternLen === 64 ? STEPS_PER_PATTERN : len });
  }

  return {
    version: 4,
    name: song.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 60) || 'Import',
    bpm: Math.max(40, Math.min(240, Math.round(song.bpm))),
    swing: 0,
    key: detectKey(song.tracks),
    channels,
    patterns,
    activePatternId: patterns[0]!.id,
    mixer: defaultMixer(),
    arrangement: { tracks: Math.min(MAX_TRACKS, 8), clips, lanes: [] },
  };
}

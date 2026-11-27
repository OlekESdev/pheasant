import { describe, expect, it } from 'vitest';
import { autoArrange } from '../library/ideaCommands';
import { addChannel, addClip, removeChannel, restoreFromTrash, updateClips } from '../project/commands';
import { createDefaultProject } from '../project/defaultProject';
import { validateProject } from '../project/validate';
import { audioClipPitch, eventsAt, slicesAt, songLength } from './sequence';

const withTag = () => {
  let doc = addChannel({ name: 'Tag', kind: 'sampler', sample: { source: { type: 'import', id: 'smp-tag', name: 'tag.wav' }, slices: [{ start: 0, pitch: 0, reverse: false }] }, note: 48 }, 'ch-tag').apply(createDefaultProject());
  doc = addClip({ id: 'a1', patternId: '', channelId: 'ch-tag', track: 2, start: 80, length: 9 }).apply(doc);
  return doc;
};

describe('klip audio na playliście (producer tag)', () => {
  it('gra raz, w całości, tylko w trybie Utwór i tylko na swoim kroku', () => {
    const doc = withTag();
    const tag = doc.channels.find((c) => c.id === 'ch-tag')!;
    const at = eventsAt(doc, 'song', 80).filter((e) => e.channel.id === 'ch-tag');
    expect(at).toHaveLength(1);
    expect(at[0]).toMatchObject({ pitch: audioClipPitch(tag), lengthTicks: 9 * 12, velocity: 1 });
    expect(audioClipPitch(tag)).toBe(60); // cały plik w oryginalnej wysokości
    expect(eventsAt(doc, 'song', 81).some((e) => e.channel.id === 'ch-tag')).toBe(false);
    expect(eventsAt(doc, 'pattern', 80).some((e) => e.channel.id === 'ch-tag')).toBe(false);
    expect(slicesAt(doc, 'song', 82).length).toBe(0); // klip audio nie udaje patternu
    expect(songLength(doc)).toBe(96);
  });
  it('wyciszony dźwięk nie gra', () => {
    const doc = withTag();
    const muted = { ...doc, channels: doc.channels.map((c) => (c.id === 'ch-tag' ? { ...c, mute: true } : c)) };
    expect(eventsAt(muted, 'song', 80).some((e) => e.channel.id === 'ch-tag')).toBe(false);
  });
  it('zapis i odczyt projektu zachowuje klip; klip bez dźwięku jest odrzucany', () => {
    const doc = withTag();
    expect(validateProject(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    const broken = JSON.parse(JSON.stringify(doc));
    broken.arrangement.clips.push({ id: 'x', patternId: '', channelId: 'nie-ma', track: 0, start: 0, length: 4 });
    expect(validateProject(broken)!.arrangement.clips.some((c) => c.id === 'x')).toBe(false);
  });
  it('przesuwanie, usunięcie dźwięku i przywrócenie z kosza', () => {
    let doc = updateClips([{ id: 'a1', patternId: '', channelId: 'ch-tag', track: 1, start: 32, length: 9 }]).apply(withTag());
    expect(doc.arrangement.clips.find((c) => c.id === 'a1')).toMatchObject({ channelId: 'ch-tag', start: 32, track: 1, patternId: '' });
    doc = removeChannel('ch-tag', 1).apply(doc);
    expect(doc.arrangement.clips.some((c) => c.channelId)).toBe(false);
    expect(validateProject(JSON.parse(JSON.stringify(doc)))!.trash![0]).toMatchObject({ kind: 'channel', clips: [{ id: 'a1' }] });
    doc = restoreFromTrash(doc.trash![0]!.id).apply(doc);
    expect(doc.arrangement.clips.find((c) => c.id === 'a1')).toMatchObject({ channelId: 'ch-tag', start: 32 });
  });
  it('„Ułóż utwór” nie kasuje tagu', () => {
    const doc = autoArrange().apply(withTag());
    expect(doc.arrangement.clips.find((c) => c.id === 'a1')).toMatchObject({ channelId: 'ch-tag', start: 80 });
  });
});

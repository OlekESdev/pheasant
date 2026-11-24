import { describe, expect, it } from 'vitest';
import { defaultChannelMix, defaultGroup, defaultMixer } from '../mixer/defaults';
import { addChannel, setChannelGroup, setChannelMix, setFxMix, setGroupMix, setMasterMix } from './commands';
import { createDefaultProject } from './defaultProject';
import { validateProject } from './validate';

describe('mikser w projekcie', () => {
  const doc = createDefaultProject();

  it('dźwięki trafiają do właściwych grup', () => {
    const groups = Object.fromEntries(doc.channels.map((c) => [c.name, c.group]));
    expect(groups).toMatchObject({ Kick: 'drums', Clap: 'drums', 'Hi-hat': 'drums', '808': 'bass' });
    expect(defaultGroup('synth')).toBe('melody');
    expect(defaultGroup('synth', ['bass'])).toBe('bass');
    expect(defaultGroup('fx')).toBe('fx');
  });

  it('nowy dźwięk dostaje kanał w mikserze z sensownymi ustawieniami', () => {
    const d = addChannel({ name: 'Hat 2', kind: 'hat' }, 'h2').apply(doc);
    const ch = d.channels.find((c) => c.id === 'h2')!;
    expect(ch.group).toBe('drums');
    expect(ch.mix.hpf).toBeGreaterThan(100);
    const bass = addChannel({ name: 'Bas', kind: 'synth', tags: ['bass'] }, 'b').apply(doc).channels.find((c) => c.id === 'b')!;
    expect(bass.group).toBe('bass');
    expect(bass.mix.duck).toBeGreaterThan(0);
  });

  it('zmiany są przycinane do zakresów', () => {
    let d = setChannelMix('ch-kick', { trim: 99, duck: -1, low: 3 }).apply(doc);
    expect(d.channels[0]!.mix).toMatchObject({ trim: 24, duck: 0, low: 3 });
    d = setGroupMix('drums', { volume: 20, mute: true }).apply(d);
    expect(d.mixer.groups.drums).toMatchObject({ volume: 6, mute: true });
    d = setMasterMix({ clip: 50, glue: 0.5 }).apply(d);
    expect(d.mixer.master).toMatchObject({ clip: 6, glue: 0.5 });
    d = setFxMix({ delayFeedback: 2, delayTime: '1/4' }).apply(d);
    expect(d.mixer.fx).toMatchObject({ delayFeedback: 0.9, delayTime: '1/4' });
    d = setChannelGroup('ch-kick', 'fx').apply(d);
    expect(d.channels[0]!.group).toBe('fx');
  });

  it('stary projekt (v2) dostaje mikser i ustawienia kanałów', () => {
    const v2 = JSON.parse(JSON.stringify(doc)) as Record<string, any>;
    v2['version'] = 2;
    delete v2['mixer'];
    for (const c of v2['channels']) {
      delete c.group;
      delete c.mix;
    }
    const fixed = validateProject(v2)!;
    expect(fixed.version).toBe(4);
    expect(fixed.mixer).toEqual(defaultMixer());
    expect(fixed.channels.find((c) => c.kind === 'hat')!.mix).toEqual(defaultChannelMix('hat', 'drums'));
    expect(fixed.channels.find((c) => c.kind === 'bass808')!.group).toBe('bass');
  });

  it('walidacja naprawia błędne wartości miksera', () => {
    const raw = JSON.parse(JSON.stringify(doc)) as Record<string, any>;
    raw['mixer'].master.volume = 'głośno';
    raw['mixer'].fx.delayTime = '1/3';
    raw['channels'][0].mix.hpf = 99999;
    raw['channels'][0].group = 'xyz';
    const fixed = validateProject(raw)!;
    expect(fixed.mixer.master.volume).toBe(defaultMixer().master.volume);
    expect(fixed.mixer.fx.delayTime).toBe('3/16');
    expect(fixed.channels[0]!.mix.hpf).toBe(1000);
    expect(fixed.channels[0]!.group).toBe('drums');
  });
});

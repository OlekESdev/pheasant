import { pl } from '../locale/pl';

export type PanelId = keyof typeof pl.panels;

export const PANEL_IDS: readonly PanelId[] = ['browser', 'sequencer', 'pianoRoll', 'playlist', 'mixer', 'voice', 'beats'];

export function isPanelId(value: string): value is PanelId {
  return (PANEL_IDS as readonly string[]).includes(value);
}

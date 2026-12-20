import { describe, expect, it } from 'vitest';
import { KEYS, comboKeys, comboLabel, matches } from './shortcuts';

const press = (key: string, init: KeyboardEventInit = {}) => new KeyboardEvent('keydown', { key, ...init });

describe('shortcuts', () => {
  it('matches a combo exactly', () => {
    expect(matches(press('a', { metaKey: true }), KEYS.selectAll)).toBe(true);
    expect(matches(press('a', { ctrlKey: true }), KEYS.selectAll)).toBe(true);
    expect(matches(press('a'), KEYS.selectAll)).toBe(false);
    expect(matches(press('A', { metaKey: true, shiftKey: true }), KEYS.selectAll)).toBe(false);
    expect(matches(press('A', { metaKey: true, shiftKey: true }), KEYS.deselectAll)).toBe(true);
    expect(matches(press('a', { altKey: true }), KEYS.addToAlbum)).toBe(false);
    expect(matches(press('D', { shiftKey: true }), KEYS.download)).toBe(true);
    expect(matches(press('d', { shiftKey: true }), KEYS.date)).toBe(false);
    // Delete and Backspace are one key; "?" comes with Shift.
    expect(matches(press('Delete'), KEYS.trash)).toBe(true);
    expect(matches(press('Backspace', { shiftKey: true }), KEYS.removeFromAlbum)).toBe(true);
    expect(matches(press('?', { shiftKey: true }), KEYS.help)).toBe(true);
  });

  it('labels keys like the keyboard', () => {
    expect(comboLabel(KEYS.selectAll, true)).toBe('⌘A');
    expect(comboLabel(KEYS.selectAll, false)).toBe('Ctrl A');
    expect(comboLabel(KEYS.removeFromAlbum, true)).toBe('⇧⌫');
    expect(comboKeys(KEYS.download, false)).toEqual(['⇧', 'D']);
  });
});

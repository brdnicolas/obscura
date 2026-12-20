import { isApple } from './platform';

/** A key, with ⌘ (Ctrl elsewhere) and/or Shift. `key` is `KeyboardEvent.key`, lower case for letters. */
export interface Combo {
  key: string;
  mod?: boolean;
  shift?: boolean;
}

/**
 * Every shortcut of the app in one place: the handlers test against these and menus show them, so
 * a key and its label never drift apart. `ShortcutsDialog` lists them.
 */
export const KEYS = {
  search: { key: 'k', mod: true },
  searchSlash: { key: '/' },
  help: { key: '?' },
  selectAll: { key: 'a', mod: true },
  deselectAll: { key: 'a', mod: true, shift: true },
  favorite: { key: 'f' },
  addToAlbum: { key: 'a' },
  date: { key: 'd' },
  download: { key: 'd', shift: true },
  rotate: { key: 'r' },
  rotateLeft: { key: 'r', shift: true },
  restore: { key: 'r' },
  trash: { key: 'Backspace' },
  removeFromAlbum: { key: 'Backspace', shift: true },
  cover: { key: 'c' },
  rename: { key: 'e' },
  merge: { key: 'm' },
  share: { key: 's' },
  newAlbum: { key: 'n' },
  layout: { key: 'g' },
  upload: { key: 'u' },
  info: { key: 'i' },
  deleteDuplicates: { key: 'Backspace', mod: true },
  addFace: { key: 'p' },
  location: { key: 'l' },
} satisfies Record<string, Combo>;

const named: Record<string, string> = {
  backspace: '⌫',
  delete: '⌫',
  escape: 'Esc',
  arrowleft: '←',
  arrowright: '→',
  ' ': '␣',
};

/** Delete and Backspace do the same everywhere (Mac keyboards only have the second). */
function sameKey(a: string, b: string): boolean {
  const norm = (k: string) => (k.toLowerCase() === 'delete' ? 'backspace' : k.toLowerCase());
  return norm(a) === norm(b);
}

/** True when the key press is this combo (and nothing else: no Alt, no extra ⌘ or Shift). */
export function matches(event: KeyboardEvent, combo: Combo): boolean {
  if (event.altKey) return false;
  if (Boolean(combo.mod) !== (event.metaKey || event.ctrlKey)) return false;
  // "?" and "/" are typed with Shift on many layouts: Shift only counts for letters and named keys.
  const printable = combo.key.length === 1 && !/[a-z]/i.test(combo.key);
  if (!printable && Boolean(combo.shift) !== event.shiftKey) return false;
  return sameKey(event.key, combo.key);
}

/** The keys as this keyboard prints them: "⌘A" or "Ctrl A", "⇧D", "⌫". */
export function comboKeys(combo: Combo, apple = isApple()): string[] {
  const keys: string[] = [];
  if (combo.mod) keys.push(apple ? '⌘' : 'Ctrl');
  if (combo.shift) keys.push('⇧');
  keys.push(named[combo.key.toLowerCase()] ?? combo.key.toUpperCase());
  return keys;
}

/** One label for a menu: "⌘A", "Ctrl A", "⇧⌫". */
export function comboLabel(combo: Combo, apple = isApple()): string {
  const keys = comboKeys(combo, apple);
  return apple ? keys.join('') : keys.join(' ');
}

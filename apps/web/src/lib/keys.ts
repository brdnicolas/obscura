/**
 * True when a key press belongs to something else: typing in a field, or an open dialog or menu,
 * or a handler that already used it. Page shortcuts then leave it alone.
 */
export function keyIsTaken(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true;
  const target = event.target as HTMLElement | null;
  if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return true;
  return Boolean(document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]'));
}

/** ⌘ on Apple keyboards, Ctrl elsewhere (both work everywhere, as in most web apps). */
export function withMod(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey;
}

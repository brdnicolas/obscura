/** Apple keyboards say ⌘; Windows and Linux say Ctrl. */
export function isApple(platform = navigator.userAgent): boolean {
  return /Mac|iPhone|iPad|iPod/i.test(platform);
}

/** The label of a ⌘/Ctrl shortcut, e.g. `shortcutLabel('K')` → "⌘K" or "Ctrl K". */
export function shortcutLabel(key: string, platform?: string): string {
  return isApple(platform) ? `⌘${key}` : `Ctrl ${key}`;
}

/** Keyboard-shortcut labels: every shortcut accepts Cmd or Ctrl, so show the one this keyboard has. */
const isMac = /mac/i.test(navigator.platform);

export const shortcut = (key: string) => (isMac ? `⌘${key}` : `Ctrl+${key}`);

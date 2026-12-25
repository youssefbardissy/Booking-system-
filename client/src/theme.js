// Light or dark colours. The choice is saved in the browser; without a
// saved choice the app follows the device setting.

const KEY = 'nile-rooms-theme';

export function initialTheme(storage = window.localStorage, prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
  let saved = null;
  try { saved = storage.getItem(KEY); } catch { /* storage can be blocked */ }
  if (saved === 'light' || saved === 'dark') return saved;
  return prefersDark ? 'dark' : 'light';
}

/** Applies the theme to the page and remembers it. */
export function applyTheme(theme, storage = window.localStorage) {
  document.documentElement.dataset.theme = theme;
  try { storage.setItem(KEY, theme); } catch { /* storage can be blocked */ }
}

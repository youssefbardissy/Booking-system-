import { describe, it, expect } from 'vitest';
import { initialTheme, applyTheme } from './theme';

const storage = (value) => ({ getItem: () => value, setItem: () => {} });

describe('initialTheme', () => {
  it('follows the device setting when nothing is saved', () => {
    expect(initialTheme(storage(null), true)).toBe('dark');
    expect(initialTheme(storage(null), false)).toBe('light');
  });
  it('prefers the saved choice and ignores unknown values', () => {
    expect(initialTheme(storage('light'), true)).toBe('light');
    expect(initialTheme(storage('purple'), true)).toBe('dark');
  });
  it('still works when storage is blocked', () => {
    const blocked = { getItem: () => { throw Error('blocked'); } };
    expect(initialTheme(blocked, false)).toBe('light');
  });
});

describe('applyTheme', () => {
  it('marks the page and saves the choice', () => {
    const saved = {};
    applyTheme('dark', { setItem: (k, v) => { saved[k] = v; } });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(saved['nile-rooms-theme']).toBe('dark');
  });
});

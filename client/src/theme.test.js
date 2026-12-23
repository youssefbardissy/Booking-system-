import { describe, it, expect } from 'vitest';
import { initialTheme } from './theme';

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

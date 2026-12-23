import { describe, it, expect } from 'vitest';
import { initialTheme } from './theme';

const storage = (value) => ({ getItem: () => value, setItem: () => {} });

describe('initialTheme', () => {
  it('follows the device setting when nothing is saved', () => {
    expect(initialTheme(storage(null), true)).toBe('dark');
    expect(initialTheme(storage(null), false)).toBe('light');
  });
});

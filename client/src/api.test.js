import { describe, it, expect, beforeEach } from 'vitest';
import { getToken, setToken, fmtTime, TIME_SLOTS } from './api';

describe('api token helpers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores, reads, and clears the auth token', () => {
    expect(getToken()).toBeNull();
    setToken('tok-123');
    expect(getToken()).toBe('tok-123');
    setToken(null);
    expect(getToken()).toBeNull();
  });
});

describe('api date and slot helpers', () => {
  it('formats time from ISO-like campus string', () => {
    expect(fmtTime('2026-12-20T09:30')).toBe('09:30');
  });

  it('builds 30-minute slots from 08:00 to 22:00', () => {
    expect(TIME_SLOTS[0]).toBe('08:00');
    expect(TIME_SLOTS.at(-1)).toBe('22:00');
    expect(TIME_SLOTS).toHaveLength(29);
  });
});

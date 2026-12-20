import { describe, it, expect, beforeEach } from 'vitest';
import { getToken, setToken } from './api';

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

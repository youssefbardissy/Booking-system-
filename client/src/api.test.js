import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getToken, setToken, fmtTime, TIME_SLOTS, api } from './api';

describe('api token helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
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

describe('api client requests', () => {
  it('sends bearer token and JSON body on POST', async () => {
    setToken('secret-jwt');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 201,
      ok: true,
      json: async () => ({ booking: { id: 5 } }),
    });

    const res = await api('/bookings', { method: 'POST', body: { roomId: 1 } });

    expect(fetchMock).toHaveBeenCalledWith('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer secret-jwt',
      },
      body: JSON.stringify({ roomId: 1 }),
    });
    expect(res).toEqual({ booking: { id: 5 } });
  });

  it('returns null for 204 responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 204,
      ok: true,
      json: async () => ({}),
    });

    await expect(api('/bookings/5', { method: 'DELETE' })).resolves.toBeNull();
  });

  it('throws error with status on non-ok responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 401,
      ok: false,
      json: async () => ({ error: 'Unauthorized' }),
    });

    await expect(api('/bookings')).rejects.toMatchObject({
      message: 'Unauthorized',
      status: 401,
    });
  });
});

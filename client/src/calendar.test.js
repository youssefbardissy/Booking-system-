import { describe, it, expect } from 'vitest';
import { toICS } from './calendar';

const booking = { id: 12, title: 'CSCI207 study group', roomName: 'A-201', building: 'Building A', start: '2026-12-23T10:00', end: '2026-12-23T11:30' };

describe('toICS', () => {
  it('writes the booking time, title and room', () => {
    const ics = toICS(booking);
    expect(ics).toContain('DTSTART:20261223T100000');
    expect(ics).toContain('DTEND:20261223T113000');
    expect(ics).toContain('SUMMARY:CSCI207 study group');
    expect(ics).toContain('UID:booking-12@nile-rooms');
  });
});

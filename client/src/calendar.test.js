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
  it('includes a DTSTAMP in UTC', () => {
    expect(toICS(booking)).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
  });
  it('uses CRLF line endings', () => {
    const ics = toICS(booking);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('escapes commas and semicolons so calendars read the text correctly', () => {
    const ics = toICS({ ...booking, title: 'Review; part 1, 2' });
    expect(ics).toContain('SUMMARY:Review\\; part 1\\, 2');
    expect(ics).toContain('LOCATION:A-201\\, Building A');
  });
});

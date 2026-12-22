// Turns a booking into a calendar file (.ics) that Google Calendar, Outlook
// and Apple Calendar can import. Times are campus local time, so they are
// written without a time zone ("floating"), like the rest of the app.

// Commas, semicolons, backslashes and new lines must be escaped in .ics text.
const escape = (text) => String(text).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');

const stamp = (t) => t.replace(/[-:]/g, '') + '00'; // "2026-12-23T10:00" -> "20261223T100000"

export function toICS(booking) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nile Rooms//Booking//EN',
    'BEGIN:VEVENT',
    `UID:booking-${booking.id}@nile-rooms`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${stamp(booking.start)}`,
    `DTEND:${stamp(booking.end)}`,
    `SUMMARY:${escape(booking.title)}`,
    `LOCATION:${escape(booking.roomName + ', ' + booking.building)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  // The .ics standard uses CRLF line endings.
  return lines.join('\r\n') + '\r\n';
}

/** Saves the booking as an .ics file in the browser's downloads. */
export function downloadICS(booking) {
  const blob = new Blob([toICS(booking)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nile-rooms-${booking.roomName}-${booking.start.slice(0, 10)}.ics`.replace(/\s+/g, '-');
  link.click();
  URL.revokeObjectURL(url);
}

// Turns a booking into a calendar file (.ics) that Google Calendar, Outlook
// and Apple Calendar can import. Times are campus local time, so they are
// written without a time zone ("floating"), like the rest of the app.

const stamp = (t) => t.replace(/[-:]/g, '') + '00'; // "2026-12-23T10:00" -> "20261223T100000"

export function toICS(booking) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nile Rooms//Booking//EN',
    'BEGIN:VEVENT',
    `UID:booking-${booking.id}@nile-rooms`,
    `DTSTART:${stamp(booking.start)}`,
    `DTEND:${stamp(booking.end)}`,
    `SUMMARY:${booking.title}`,
    `LOCATION:${booking.roomName}, ${booking.building}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\n');
}

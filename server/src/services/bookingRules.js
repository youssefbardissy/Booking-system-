// Business rules for bookings. Kept free of Express so they are easy to unit test.
// Times are local campus time strings: "YYYY-MM-DDTHH:MM" (compared lexically).

// SHAPE_RE checks the layout only; TIME_RE also checks month 01-12,
// day 01-31, hour 00-23 and minute 00-59. isRealTime() adds the calendar
// check (no 2027-02-30).
const SHAPE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const TIME_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d$/;
const OPEN_HOUR = 8; // 08:00
const CLOSE_HOUR = 22; // 22:00
const MAX_HOURS = 4;

function toMinutes(t) {
  const [h, m] = t.slice(11).split(':').map(Number);
  return h * 60 + m;
}

function nowLocal(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/** True when the string is a date and time that exists on the calendar. */
function isRealTime(t) {
  if (!TIME_RE.test(t)) return false;
  const [y, m, d] = t.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** Returns an error message, or null if the slot is valid. */
function validateSlot(start, end, now = nowLocal()) {
  if (!SHAPE_RE.test(start || '') || !SHAPE_RE.test(end || '')) {
    return 'Start and end must be in YYYY-MM-DDTHH:MM format';
  }
  if (!isRealTime(start) || !isRealTime(end)) return 'That date or time does not exist';
  if (start.slice(0, 10) !== end.slice(0, 10)) return 'A booking must start and end on the same day';
  if (end <= start) return 'End time must be after start time';
  if (start < now) return 'You cannot book a time in the past';

  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s < OPEN_HOUR * 60 || e > CLOSE_HOUR * 60) {
    return `Rooms can only be booked between ${OPEN_HOUR}:00 and ${CLOSE_HOUR}:00`;
  }
  if (e - s > MAX_HOURS * 60) return `A booking cannot be longer than ${MAX_HOURS} hours`;
  if (s % 30 !== 0 || e % 30 !== 0) return 'Bookings must start and end on the hour or half hour';
  return null;
}

/**
 * Checks the attendee count against a room.
 * Missing (undefined, null or '') means 1 person. Anything else must be a
 * whole number from 1 up to the room's capacity.
 * Returns { value } when valid, or { error } with a message.
 */
function validateAttendees(raw, room) {
  const value = raw === undefined || raw === null || raw === '' ? 1 : Number(raw);
  if (typeof raw === 'boolean' || !Number.isInteger(value) || value < 1) {
    return { error: 'Attendees must be a whole number of at least 1' };
  }
  if (value > room.capacity) return { error: `${room.name} only fits ${room.capacity} people` };
  return { value };
}

/**
 * Whether `user` may cancel `booking` at time `now`.
 * Returns null when allowed, or { status, error } with the HTTP status to send.
 * Order matters: ownership is checked before state, so a stranger cannot
 * learn a booking's status from the error message.
 */
function checkCancel(booking, user, now = nowLocal()) {
  if (booking.user_id !== user.id && user.role !== 'admin') {
    return { status: 403, error: 'You can only cancel your own bookings' };
  }
  if (!['pending', 'approved'].includes(booking.status)) {
    return { status: 400, error: `Booking is already ${booking.status}` };
  }
  if (booking.start_time < now) return { status: 400, error: 'Past bookings cannot be cancelled' };
  return null;
}

/** Halls need admin approval; everything else is confirmed instantly. */
function initialStatus(room, user) {
  if (user.role === 'admin') return 'approved';
  return room.type === 'hall' ? 'pending' : 'approved';
}

/** Active bookings (pending or approved) in the room that overlap [start, end). */
function findConflicts(db, roomId, start, end, excludeId = 0) {
  return db
    .prepare(
      `SELECT id, start_time, end_time, status FROM bookings
       WHERE room_id = ? AND id != ? AND status IN ('pending', 'approved')
         AND start_time < ? AND end_time > ?`
    )
    .all(roomId, excludeId, end, start);
}

module.exports = {
  validateSlot,
  isRealTime,
  validateAttendees,
  checkCancel,
  initialStatus,
  findConflicts,
  nowLocal,
  TIME_RE,
};

// Unit tests for server/src/services/bookingRules.js.
// validateSlot() takes `now` as a parameter, so these tests pin the clock
// and never depend on today's date.

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateSlot,
  validateAttendees,
  checkCancel,
  initialStatus,
  nowLocal,
  TIME_RE,
  findConflicts,
} = require('../src/services/bookingRules');
const { createTestContext, roomByName } = require('./helpers');

const NOW = '2026-12-01T09:00';
const DAY = '2026-12-20';
const at = (hhmm, day = DAY) => `${day}T${hhmm}`;
const check = (from, to, now = NOW) => validateSlot(at(from), at(to), now);

describe('validateSlot: format', () => {
  test('accepts a normal one-hour slot', () => {
    assert.equal(check('10:00', '11:00'), null);
  });

  const FORMAT_ERROR = 'Start and end must be in YYYY-MM-DDTHH:MM format';
  for (const [label, start, end] of [
    ['missing start', undefined, at('11:00')],
    ['missing end', at('10:00'), undefined],
    ['empty strings', '', ''],
    ['a space instead of T', `${DAY} 10:00`, at('11:00')],
    ['seconds included', at('10:00:00'), at('11:00')],
    ['single-digit hour', at('9:00'), at('10:00')],
    ['a date only', DAY, at('11:00')],
  ]) {
    test(`rejects ${label}`, () => {
      assert.equal(validateSlot(start, end, NOW), FORMAT_ERROR);
    });
  }

  test('rejects a booking that runs into the next day', () => {
    assert.equal(
      validateSlot(at('21:00'), at('09:00', '2026-12-21'), NOW),
      'A booking must start and end on the same day'
    );
  });

  test('rejects an end time equal to the start time', () => {
    assert.equal(check('10:00', '10:00'), 'End time must be after start time');
  });

  test('rejects an end time before the start time', () => {
    assert.equal(check('11:00', '10:00'), 'End time must be after start time');
  });
});

describe('validateSlot: opening hours', () => {
  const HOURS_ERROR = 'Rooms can only be booked between 8:00 and 22:00';

  test('accepts the first slot of the day (08:00)', () => {
    assert.equal(check('08:00', '09:00'), null);
  });

  test('accepts the last slot of the day (ending 22:00)', () => {
    assert.equal(check('21:30', '22:00'), null);
  });

  test('rejects a start before 08:00', () => {
    assert.equal(check('07:30', '09:00'), HOURS_ERROR);
  });

  test('rejects an end after 22:00', () => {
    assert.equal(check('21:30', '22:30'), HOURS_ERROR);
  });
});

describe('validateSlot: 30-minute steps', () => {
  const STEP_ERROR = 'Bookings must start and end on the hour or half hour';

  test('accepts half-hour boundaries', () => {
    assert.equal(check('10:30', '11:30'), null);
  });

  test('rejects a start at :15', () => {
    assert.equal(check('10:15', '11:00'), STEP_ERROR);
  });

  test('rejects an end at :45', () => {
    assert.equal(check('10:00', '10:45'), STEP_ERROR);
  });

  test('rejects a one-minute offset', () => {
    assert.equal(check('10:01', '11:00'), STEP_ERROR);
  });
});

describe('validateSlot: length and past times', () => {
  test('accepts exactly 4 hours', () => {
    assert.equal(check('08:00', '12:00'), null);
  });

  test('rejects 4 hours 30 minutes', () => {
    assert.equal(check('08:00', '12:30'), 'A booking cannot be longer than 4 hours');
  });

  test('accepts the shortest booking (30 minutes)', () => {
    assert.equal(check('10:00', '10:30'), null);
  });

  test('rejects a start earlier the same day', () => {
    assert.equal(
      validateSlot(at('10:00', '2026-12-01'), at('11:00', '2026-12-01'), '2026-12-01T10:15'),
      'You cannot book a time in the past'
    );
  });

  test('rejects a past day', () => {
    assert.equal(validateSlot(at('10:00', '2026-11-30'), at('11:00', '2026-11-30'), NOW), 'You cannot book a time in the past');
  });

  test('accepts a start at exactly the current minute', () => {
    assert.equal(validateSlot(at('10:00', '2026-12-01'), at('11:00', '2026-12-01'), '2026-12-01T10:00'), null);
  });

  test('uses the real clock when no time is passed in', () => {
    assert.equal(validateSlot('2000-01-03T10:00', '2000-01-03T11:00'), 'You cannot book a time in the past');
  });
});

describe('initialStatus', () => {
  const room = (type) => ({ type });
  const user = (role) => ({ role });

  for (const role of ['student', 'staff']) {
    test(`a ${role}'s hall booking starts as pending`, () => {
      assert.equal(initialStatus(room('hall'), user(role)), 'pending');
    });
  }

  for (const type of ['classroom', 'lab', 'meeting']) {
    test(`a ${type} booking is approved straight away`, () => {
      assert.equal(initialStatus(room(type), user('student')), 'approved');
    });
  }

  test("an admin's hall booking skips approval", () => {
    assert.equal(initialStatus(room('hall'), user('admin')), 'approved');
  });
});

describe('nowLocal', () => {
  test('formats a date as local YYYY-MM-DDTHH:MM', () => {
    assert.equal(nowLocal(new Date(2026, 0, 5, 7, 3)), '2026-01-05T07:03');
  });

  test('produces a string that matches TIME_RE', () => {
    assert.match(nowLocal(), TIME_RE);
  });
});

describe('findConflicts', () => {
  // One seeded database with a single approved booking in A-101, 10:00 to 12:00.
  const setup = () => {
    const { db } = createTestContext();
    const a101 = roomByName(db, 'A-101');
    const a102 = roomByName(db, 'A-102');
    const userId = db.prepare("SELECT id FROM users WHERE role = 'student'").get().id;
    const book = (roomId, from, to, status = 'approved') =>
      db
        .prepare(
          'INSERT INTO bookings (room_id, user_id, title, start_time, end_time, status) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(roomId, userId, 'Existing', at(from), at(to), status).lastInsertRowid;
    const existingId = book(a101.id, '10:00', '12:00');
    const conflicts = (from, to, roomId = a101.id, excludeId) =>
      findConflicts(db, roomId, at(from), at(to), excludeId);
    return { db, a101, a102, book, existingId, conflicts };
  };

  test('finds nothing in an empty room', () => {
    const { a102, conflicts } = setup();
    assert.deepEqual(conflicts('10:00', '12:00', a102.id), []);
  });

  for (const [label, from, to] of [
    ['the exact same slot', '10:00', '12:00'],
    ['a slot overlapping the start', '09:00', '10:30'],
    ['a slot overlapping the end', '11:30', '13:00'],
    ['a slot inside the booking', '10:30', '11:00'],
    ['a slot around the booking', '09:00', '13:00'],
  ]) {
    test(`detects ${label}`, () => {
      const { conflicts, existingId } = setup();
      assert.deepEqual(conflicts(from, to).map((b) => b.id), [existingId]);
    });
  }

  test('allows a booking that ends when the existing one starts', () => {
    assert.deepEqual(setup().conflicts('09:00', '10:00'), []);
  });

  test('allows a booking that starts when the existing one ends', () => {
    assert.deepEqual(setup().conflicts('12:00', '13:00'), []);
  });

  test('ignores bookings in other rooms', () => {
    const { a102, conflicts } = setup();
    assert.deepEqual(conflicts('10:00', '12:00', a102.id), []);
  });

  test('ignores bookings on other days', () => {
    const { db, a101 } = setup();
    assert.deepEqual(findConflicts(db, a101.id, at('10:00', '2026-12-21'), at('12:00', '2026-12-21')), []);
  });

  for (const status of ['cancelled', 'rejected']) {
    test(`ignores ${status} bookings`, () => {
      const { a102, book, conflicts } = setup();
      book(a102.id, '10:00', '12:00', status);
      assert.deepEqual(conflicts('10:00', '12:00', a102.id), []);
    });
  }

  test('counts a pending hall request as taken', () => {
    const { a102, book, conflicts } = setup();
    const pendingId = book(a102.id, '10:00', '12:00', 'pending');
    assert.deepEqual(conflicts('11:00', '11:30', a102.id).map((b) => b.id), [pendingId]);
  });

  test('skips the booking passed as excludeId', () => {
    const { a101, existingId, conflicts } = setup();
    assert.deepEqual(conflicts('10:00', '12:00', a101.id, existingId), []);
  });

  test('returns every overlapping booking', () => {
    const { a101, book, existingId, conflicts } = setup();
    const laterId = book(a101.id, '13:00', '14:00');
    assert.deepEqual(conflicts('11:00', '13:30', a101.id).map((b) => b.id).sort(), [existingId, laterId].sort());
  });
});

describe('validateSlot: impossible dates and times', () => {
  const INVALID = 'That date or time does not exist';

  for (const [label, start, end] of [
    ['minute 60', at('10:60'), at('11:30')],
    ['an end at minute 60', at('09:00'), at('10:60')],
    ['hour 24', at('24:00'), at('24:30')],
    ['month 13', '2026-13-01T10:00', '2026-13-01T11:00'],
    ['month 00', '2026-00-10T10:00', '2026-00-10T11:00'],
    ['day 00', '2026-12-00T10:00', '2026-12-00T11:00'],
    ['February 30', '2027-02-30T10:00', '2027-02-30T11:00'],
    ['February 29 in a non-leap year', '2027-02-29T10:00', '2027-02-29T11:00'],
    ['April 31', '2027-04-31T10:00', '2027-04-31T11:00'],
  ]) {
    test(`rejects ${label}`, () => {
      assert.equal(validateSlot(start, end, NOW), INVALID);
    });
  }

  test('accepts February 29 in a leap year', () => {
    assert.equal(validateSlot('2028-02-29T10:00', '2028-02-29T11:00', NOW), null);
  });

  test('TIME_RE rejects out-of-range hours and minutes', () => {
    assert.doesNotMatch('2026-12-20T25:00', TIME_RE);
    assert.doesNotMatch('2026-12-20T10:61', TIME_RE);
    assert.match('2026-12-20T23:59', TIME_RE);
  });
});

describe('validateAttendees', () => {
  const room = { name: 'A-201', capacity: 8 };
  const INVALID = 'Attendees must be a whole number of at least 1';

  for (const raw of [undefined, null, '']) {
    test(`treats ${JSON.stringify(raw) ?? 'undefined'} as 1 person`, () => {
      assert.deepEqual(validateAttendees(raw, room), { value: 1 });
    });
  }

  test('accepts a number within capacity', () => {
    assert.deepEqual(validateAttendees(5, room), { value: 5 });
  });

  test('accepts a numeric string from a form', () => {
    assert.deepEqual(validateAttendees('5', room), { value: 5 });
  });

  test('accepts exactly the capacity', () => {
    assert.deepEqual(validateAttendees(8, room), { value: 8 });
  });

  test('rejects one more than the capacity', () => {
    assert.deepEqual(validateAttendees(9, room), { error: 'A-201 only fits 8 people' });
  });

  for (const raw of [0, -3, 2.5, 'abc', true, false]) {
    test(`rejects ${JSON.stringify(raw)}`, () => {
      assert.deepEqual(validateAttendees(raw, room), { error: INVALID });
    });
  }
});

describe('checkCancel', () => {
  const NOW_C = '2026-12-10T12:00';
  const owner = { id: 3, role: 'student' };
  const stranger = { id: 2, role: 'staff' };
  const admin = { id: 1, role: 'admin' };
  const booking = (over = {}) => ({ user_id: 3, status: 'approved', start_time: '2026-12-11T10:00', ...over });

  test('the owner can cancel an upcoming approved booking', () => {
    assert.equal(checkCancel(booking(), owner, NOW_C), null);
  });

  test('the owner can cancel a pending hall request', () => {
    assert.equal(checkCancel(booking({ status: 'pending' }), owner, NOW_C), null);
  });

  test("an admin can cancel someone else's booking", () => {
    assert.equal(checkCancel(booking(), admin, NOW_C), null);
  });

  test("another user cannot cancel it (403)", () => {
    assert.deepEqual(checkCancel(booking(), stranger, NOW_C), {
      status: 403,
      error: 'You can only cancel your own bookings',
    });
  });

  test('ownership is checked before status, so strangers learn nothing', () => {
    assert.equal(checkCancel(booking({ status: 'cancelled' }), stranger, NOW_C).status, 403);
  });

  for (const status of ['cancelled', 'rejected']) {
    test(`a ${status} booking cannot be cancelled again (400)`, () => {
      assert.deepEqual(checkCancel(booking({ status }), owner, NOW_C), {
        status: 400,
        error: `Booking is already ${status}`,
      });
    });
  }

  test('a booking that already started cannot be cancelled (400)', () => {
    assert.deepEqual(checkCancel(booking({ start_time: '2026-12-10T11:30' }), owner, NOW_C), {
      status: 400,
      error: 'Past bookings cannot be cancelled',
    });
  });

  test('a booking starting this exact minute can still be cancelled', () => {
    assert.equal(checkCancel(booking({ start_time: NOW_C }), owner, NOW_C), null);
  });
});

// Unit tests for server/src/services/bookingRules.js.
// validateSlot() takes `now` as a parameter, so these tests pin the clock
// and never depend on today's date.

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { validateSlot, initialStatus, nowLocal, TIME_RE } = require('../src/services/bookingRules');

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

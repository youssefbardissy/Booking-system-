// Regression tests: POST /api/bookings used `Number(attendees || 1)`, so a
// count of 0 was silently saved as 1 person instead of being refused.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, slot, roomByName } = require('./helpers');

async function book(attendees) {
  const { api, db } = createTestContext();
  const token = await loginAs(api, 'student');
  const res = await api
    .post('/api/bookings')
    .set('Authorization', bearer(token))
    .send({ roomId: roomByName(db, 'A-201').id, title: 'Team sync', attendees, ...slot(7, '10:00', '11:00') });
  const stored = db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n;
  return { res, stored };
}

test('POST /api/bookings refuses 0 attendees instead of saving 1', async () => {
  const { res, stored } = await book(0);
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Attendees must be a whole number of at least 1');
  assert.equal(stored, 0);
});

test('POST /api/bookings refuses attendees: true', async () => {
  const { res, stored } = await book(true);
  assert.equal(res.status, 400);
  assert.equal(stored, 0);
});

test('POST /api/bookings still defaults a missing count to 1', async () => {
  const { res } = await book(undefined);
  assert.equal(res.status, 201);
  assert.equal(res.body.booking.attendees, 1);
});

test('POST /api/bookings still refuses more people than seats', async () => {
  const { res } = await book(9);
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'A-201 only fits 8 people');
});

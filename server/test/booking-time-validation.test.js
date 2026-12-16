// Regression test for the impossible-time bug: the API itself must refuse
// the booking, not just the rule function.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, futureDay, roomByName } = require('./helpers');

test('POST /api/bookings refuses a time that does not exist', async () => {
  const { api, db } = createTestContext();
  const token = await loginAs(api, 'student');
  const day = futureDay(7);

  const res = await api
    .post('/api/bookings')
    .set('Authorization', bearer(token))
    .send({ roomId: roomByName(db, 'A-101').id, title: 'Bad time', attendees: 2, start: `${day}T10:60`, end: `${day}T11:30` });

  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'That date or time does not exist');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 0, 'nothing was stored');
});

test('GET /api/rooms skips the availability check for an impossible time', async () => {
  const { api } = createTestContext();
  const token = await loginAs(api, 'student');
  const day = futureDay(7);

  const res = await api
    .get(`/api/rooms?start=${day}T10:60&end=${day}T11:30`)
    .set('Authorization', bearer(token));

  assert.equal(res.status, 200);
  assert.ok(res.body.rooms.every((r) => !('available' in r)));
});

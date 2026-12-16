// Wiring check for the cancel route after moving its rules into checkCancel().
// The full cancel matrix lives in the unit tests; these only prove the route
// passes the result through with the right status.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, slot, roomByName } = require('./helpers');

async function setup() {
  const ctx = createTestContext();
  const student = await loginAs(ctx.api, 'student');
  const staff = await loginAs(ctx.api, 'staff');
  const res = await ctx.api
    .post('/api/bookings')
    .set('Authorization', bearer(student))
    .send({ roomId: roomByName(ctx.db, 'A-101').id, title: 'Study group', attendees: 4, ...slot(7, '10:00', '11:00') });
  return { ...ctx, student, staff, id: res.body.booking.id };
}

test('PATCH /api/bookings/:id/cancel lets the owner cancel', async () => {
  const { api, student, id } = await setup();
  const res = await api.patch(`/api/bookings/${id}/cancel`).set('Authorization', bearer(student));
  assert.equal(res.status, 200);
  assert.equal(res.body.booking.status, 'cancelled');
});

test('PATCH /api/bookings/:id/cancel returns 403 for another user', async () => {
  const { api, staff, id } = await setup();
  const res = await api.patch(`/api/bookings/${id}/cancel`).set('Authorization', bearer(staff));
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'You can only cancel your own bookings');
});

test('PATCH /api/bookings/:id/cancel returns 400 the second time', async () => {
  const { api, student, id } = await setup();
  await api.patch(`/api/bookings/${id}/cancel`).set('Authorization', bearer(student));
  const res = await api.patch(`/api/bookings/${id}/cancel`).set('Authorization', bearer(student));
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Booking is already cancelled');
});

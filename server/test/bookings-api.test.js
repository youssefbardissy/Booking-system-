const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, slot, roomByName, demoUser } = require('./helpers');

async function context(t) {
  const { api, db } = createTestContext();
  t.after(() => db.close());
  const student = await loginAs(api, 'student');
  const request = (method, path = '', token = student) => api[method]('/api/bookings' + path).set('Authorization', bearer(token));
  const payload = (room = 'A-101', time = slot(7, '10:00', '11:00')) => ({ roomId: roomByName(db, room).id, title: 'Study session', attendees: 4, ...time });
  const create = async (input = payload(), token = student) => (await request('post', '', token).send(input).expect(201)).body.booking;
  return { api, db, student, request, payload, create };
}

test('creation persists an approved classroom booking with the authenticated owner', async t => {
  const { db, payload, create } = await context(t);
  const input = payload();
  const booking = await create({ ...input, title: '  Study session  ', status: 'pending', userId: -1 });
  const user = db.prepare('SELECT id, name, email FROM users WHERE email = ?').get(demoUser('student').email);
  assert.deepEqual(booking, { id: booking.id, roomName: 'A-101', building: 'Building A', userId: user.id, userName: user.name, userEmail: user.email, ...input, status: 'approved', createdAt: booking.createdAt });
  const saved = db.prepare('SELECT room_id, user_id, title, status FROM bookings WHERE id = ?').get(booking.id);
  assert.deepEqual(saved, { room_id: input.roomId, user_id: user.id, title: input.title, status: 'approved' });
});

test('missing room or blank title returns 400 without inserting a booking', async t => {
  const { db, payload, request } = await context(t);
  for (const input of [{ ...payload(), roomId: undefined }, { ...payload(), title: '   ' }]) {
    await request('post').send(input).expect(400, { error: 'Room and title are required' });
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 0);
});

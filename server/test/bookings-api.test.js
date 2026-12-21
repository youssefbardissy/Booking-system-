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

test('disabled and unknown rooms cannot receive bookings', async t => {
  const { db, payload, request } = await context(t);
  const input = payload();
  db.prepare('UPDATE rooms SET is_active = 0 WHERE id = ?').run(input.roomId);
  await request('post').send(input).expect(404, { error: 'Room not found' });
  await request('post').send({ ...input, roomId: -1 }).expect(404, { error: 'Room not found' });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 0);
});

test('an approved booking blocks overlapping requests from another user', async t => {
  const { api, db, payload, create, request } = await context(t);
  await create();
  const staff = await loginAs(api, 'staff');
  await request('post', '', staff).send(payload('A-101', slot(7, '10:30', '11:30'))).expect(409, { error: 'That room is already booked for part of this time' });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 1);
});

test('adjacent classroom slots and simultaneous bookings in different rooms succeed', async t => {
  const { payload, create, db } = await context(t);
  await create();
  const adjacent = await create(payload('A-101', slot(7, '11:00', '12:00')));
  const other = await create(payload('A-201'));
  assert.equal(adjacent.status, 'approved');
  assert.equal(other.status, 'approved');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 3);
});

test('concurrent requests for one slot result in one booking and one conflict', async t => {
  const { request, payload, db } = await context(t);
  const results = await Promise.all([request('post').send(payload()), request('post').send(payload())]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 1);
});

test('booking at exact room capacity stores the requested attendance', async t => {
  const { create, payload, db } = await context(t);
  const room = roomByName(db, 'A-201');
  const booking = await create({ ...payload('A-201'), attendees: room.capacity });
  assert.equal(booking.attendees, room.capacity);
  assert.equal(db.prepare('SELECT attendees FROM bookings WHERE id = ?').get(booking.id).attendees, room.capacity);
});

test('student hall booking remains pending and blocks another request', async t => {
  const { api, db, create, payload, request } = await context(t);
  const booking = await create(payload('Main Hall'));
  assert.equal(booking.status, 'pending');
  const staff = await loginAs(api, 'staff');
  await request('post', '', staff).send(payload('Main Hall')).expect(409);
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id = ?').get(booking.id).status, 'pending');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 1);
});

test('admin hall bookings are immediately approved', async t => {
  const { api, create, payload, db } = await context(t);
  const admin = await loginAs(api, 'admin');
  const booking = await create(payload('Main Hall'), admin);
  assert.equal(booking.status, 'approved');
  assert.equal(booking.userEmail, demoUser('admin').email);
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id = ?').get(booking.id).status, 'approved');
});

test('mine returns only the authenticated owner bookings in descending start order', async t => {
  const { api, create, payload, request } = await context(t);
  const first = await create();
  const later = await create(payload('A-101', slot(7, '12:00', '13:00')));
  const staff = await loginAs(api, 'staff');
  const other = await create(payload('A-201'), staff);
  await request('get', '/mine').expect(200, { bookings: [later, first] });
  await request('get', '/mine', staff).expect(200, { bookings: [other] });
});

test('cancelling an owned booking releases its slot while preserving history', async t => {
  const { api, create, payload, request, db } = await context(t);
  const original = await create();
  await request('patch', '/' + original.id + '/cancel').expect(200, { booking: { ...original, status: 'cancelled' } });
  const staff = await loginAs(api, 'staff');
  const replacement = await create(payload(), staff);
  assert.notEqual(replacement.id, original.id);
  assert.equal(replacement.status, 'approved');
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id = ?').get(original.id).status, 'cancelled');
});

test('admin can cancel another user pending hall reservation', async t => {
  const { api, create, payload, request } = await context(t);
  const booking = await create(payload('Main Hall'));
  const admin = await loginAs(api, 'admin');
  await request('patch', '/' + booking.id + '/cancel', admin).expect(200, { booking: { ...booking, status: 'cancelled' } });
  await request('get', '/mine').expect(200, { bookings: [{ ...booking, status: 'cancelled' }] });
});

test('admin approval persists and keeps the hall slot reserved', async t => {
  const { api, create, payload, request, db } = await context(t);
  const hall = payload('Main Hall');
  const booking = await create(hall);
  const admin = await loginAs(api, 'admin');
  await request('patch', '/' + booking.id + '/status', admin).send({ status: 'approved' }).expect(200, { booking: { ...booking, status: 'approved' } });
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id = ?').get(booking.id).status, 'approved');
  await request('post', '', admin).send(hall).expect(409);
});

test('admin rejection releases the hall slot and keeps the rejected booking', async t => {
  const { api, create, payload, request } = await context(t);
  const hall = payload('Main Hall');
  const original = await create(hall);
  const admin = await loginAs(api, 'admin');
  await request('patch', '/' + original.id + '/status', admin).send({ status: 'rejected' }).expect(200, { booking: { ...original, status: 'rejected' } });
  const replacement = await create(hall);
  assert.notEqual(replacement.id, original.id);
  assert.equal(replacement.status, 'pending');
  await request('get', '/mine').expect(200).then(res => {
    assert.equal(res.body.bookings.find(b => b.id === original.id).status, 'rejected');
    assert.equal(res.body.bookings.length, 2);
  });
});

test('only admins can review bookings and only pending decisions are accepted', async t => {
  const { api, create, payload, request, db } = await context(t);
  const pending = await create(payload('Main Hall'));
  const approved = await create();
  const admin = await loginAs(api, 'admin');
  const staff = await loginAs(api, 'staff');
  const path = '/' + pending.id + '/status';
  for (const token of [undefined, staff]) {
    await request('patch', path, token).send({ status: 'approved' }).expect(403);
  }
  await request('patch', path, admin).send({ status: 'cancelled' }).expect(400, { error: 'Status must be approved or rejected' });
  await request('patch', '/' + approved.id + '/status', admin).send({ status: 'rejected' }).expect(400, { error: 'Only pending bookings can be reviewed' });
  await request('patch', '/-1/status', admin).send({ status: 'approved' }).expect(404, { error: 'Booking not found' });
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id = ?').get(pending.id).status, 'pending');
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id = ?').get(approved.id).status, 'approved');
});

test('admin summary counts active rooms, users, pending halls and only approved bookings today', async t => {
  const { api, db, create, payload, request } = await context(t);
  const admin = await loginAs(api, 'admin');
  const rooms = db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE is_active = 1').get().n;
  const users = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  await request('get', '/stats/summary').expect(403);
  await request('get', '/stats/summary', admin).expect(200, { rooms, users, pending: 0, today: 0 });
  await create(payload('Main Hall'));
  await create();
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(demoUser('student').email);
  const time = slot(0, '08:00', '09:00');
  const insert = db.prepare('INSERT INTO bookings (room_id, user_id, title, start_time, end_time, status) VALUES (?, ?, ?, ?, ?, ?)');
  for (const status of ['approved', 'cancelled', 'rejected']) {
    insert.run(roomByName(db, 'A-201').id, user.id, 'Today fixture', time.start, time.end, status);
  }
  db.prepare('UPDATE rooms SET is_active = 0 WHERE id = ?').run(roomByName(db, 'A-201').id);
  await request('get', '/stats/summary', admin).expect(200, { rooms: rooms - 1, users, pending: 1, today: 1 });
});

test('admin booking lists expose all owners and filter status while students are denied', async t => {
  const { api, create, payload, request } = await context(t);
  const pending = await create(payload('Main Hall'));
  const staff = await loginAs(api, 'staff');
  const approved = await create(payload('A-101', slot(7, '12:00', '13:00')), staff);
  const admin = await loginAs(api, 'admin');
  await request('get').expect(403);
  await request('get', '', admin).expect(200, { bookings: [approved, pending] });
  await request('get', '?status=pending', admin).expect(200, { bookings: [pending] });
  await request('get', '?status=approved', admin).expect(200, { bookings: [approved] });
  await request('get', '?status=rejected', admin).expect(200, { bookings: [] });
});

test('all booking endpoints require a valid session before accessing data', async t => {
  const { api, db, create, payload } = await context(t);
  const booking = await create(payload('Main Hall'));
  const routes = [['get', '/mine'], ['get', ''], ['get', '/stats/summary'], ['post', ''], ['patch', '/' + booking.id + '/cancel'], ['patch', '/' + booking.id + '/status']];
  for (const [method, path] of routes) {
    const call = () => api[method]('/api/bookings' + path);
    await call().expect(401, { error: 'Not signed in' });
    await call().set('Authorization', bearer('invalid-token')).expect(401, { error: 'Session expired, please sign in again' });
  }
  assert.deepEqual(db.prepare('SELECT id, status FROM bookings').all(), [{ id: booking.id, status: 'pending' }]);
});

test('past bookings cannot be cancelled even by their owner or an admin', async t => {
  const { api, db, request } = await context(t);
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(demoUser('student').email);
  const time = slot(-1, '10:00', '11:00');
  const info = db.prepare('INSERT INTO bookings (room_id, user_id, title, start_time, end_time, status) VALUES (?, ?, ?, ?, ?, ?)').run(roomByName(db, 'A-101').id, user.id, 'Past fixture', time.start, time.end, 'approved');
  const admin = await loginAs(api, 'admin');
  for (const token of [undefined, admin]) {
    await request('patch', '/' + info.lastInsertRowid + '/cancel', token).expect(400, { error: 'Past bookings cannot be cancelled' });
  }
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id = ?').get(info.lastInsertRowid).status, 'approved');
});

test('cancelling a missing booking returns 404 without changing another reservation', async t => {
  const { api, db, create, request } = await context(t);
  const booking = await create();
  const admin = await loginAs(api, 'admin');
  for (const token of [undefined, admin]) {
    await request('patch', '/-1/cancel', token).expect(404, { error: 'Booking not found' });
  }
  assert.deepEqual(db.prepare('SELECT id, status FROM bookings').all(), [{ id: booking.id, status: 'approved' }]);
});

test('booking API accepts exact slot limits and rejects invalid time boundaries without writes', async t => {
  const { create, request, payload, db } = await context(t);
  const limits = [
    ['07:30', '08:00', 'Rooms can only be booked between 8:00 and 22:00'],
    ['21:30', '22:30', 'Rooms can only be booked between 8:00 and 22:00'],
    ['10:00', '14:30', 'A booking cannot be longer than 4 hours'],
    ['10:15', '11:00', 'Bookings must start and end on the hour or half hour'],
    ['11:00', '10:00', 'End time must be after start time'],
  ];
  for (const [start, end, error] of limits) {
    await request('post').send(payload('A-101', slot(7, start, end))).expect(400, { error });
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 0);
  for (const [start, end] of [['08:00', '12:00'], ['21:30', '22:00']]) {
    const input = payload('A-101', slot(7, start, end));
    const booking = await create(input);
    assert.equal(booking.start, input.start);
    assert.equal(booking.end, input.end);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 2);
});

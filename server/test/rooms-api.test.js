const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, roomByName, slot, demoUser } = require('./helpers');

async function rooms(t) {
  const { api, db } = createTestContext();
  t.after(() => db.close());
  const student = await loginAs(api, 'student');
  const get = (path, token = student) => api.get('/api/rooms' + path).set('Authorization', bearer(token));
  const list = async (query, token) => (await get('', token).query(query).expect(200)).body.rooms;
  return { api, db, get, list };
}

test('building filter returns the matching rooms in name order without slot flags', async (t) => {
  const { list } = await rooms(t);
  const matches = await list({ building: 'Building B' });
  assert.deepEqual(matches.map(r => r.name), ['B-301', 'B-Lab1', 'B-Lab2']);
  assert.ok(matches.every(r => r.building === 'Building B' && !('available' in r)));
  assert.deepEqual(await list({ building: 'Unknown' }), []);
});

test('type and minimum capacity combine with the building filter at the exact limit', async (t) => {
  const { list } = await rooms(t);
  const query = { type: 'meeting', minCapacity: 8 };
  assert.deepEqual((await list(query)).map(r => r.name), ['A-201', 'B-301']);
  assert.deepEqual((await list({ ...query, building: 'Building A' })).map(r => r.name), ['A-201']);
  assert.deepEqual(await list({ ...query, building: 'Building A', minCapacity: 9 }), []);
});

test('building choices are distinct and omit buildings without active rooms', async (t) => {
  const { db, get } = await rooms(t);
  db.prepare('UPDATE rooms SET is_active = 0 WHERE building = ?').run('Library');
  await get('/buildings').expect(200, { buildings: ['Building A', 'Building B', 'Main Building'] });
});

test('only an admin explicitly requesting inactive rooms sees them in search', async (t) => {
  const { api, db, list } = await rooms(t);
  db.prepare('UPDATE rooms SET is_active = 0 WHERE name = ?').run('A-102');
  const query = { type: 'classroom', includeInactive: true };
  const admin = await loginAs(api, 'admin');
  const staff = await loginAs(api, 'staff');
  for (const result of [await list(query), await list(query, staff), await list({ type: 'classroom' }, admin)]) {
    assert.deepEqual(result.map(r => r.name), ['A-101']);
  }
  assert.deepEqual((await list(query, admin)).map(r => [r.name, r.isActive]), [
    ['A-101', true], ['A-102', false],
  ]);
});

function reservation(db, room, time, status, role = 'staff') {
  const { id } = roomByName(db, room);
  const owner = db.prepare('SELECT id FROM users WHERE email = ?').get(demoUser(role).email);
  const title = 'Private meeting';
  const result = db.prepare(
    'INSERT INTO bookings (room_id, user_id, title, start_time, end_time, status) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, owner.id, title, time.start, time.end, status);
  return { id: result.lastInsertRowid, title, ...time, status };
}

test('availability blocks overlapping approved and pending slots only in the affected rooms', async (t) => {
  const { db, list } = await rooms(t);
  const time = slot(7, '10:00', '11:00');
  reservation(db, 'A-101', time, 'approved');
  reservation(db, 'Main Hall', time, 'pending');
  const result = await list(slot(7, '10:30', '11:30'));
  assert.deepEqual(result.filter(r => r.available === false).map(r => r.name), ['A-101', 'Main Hall']);
  assert.equal(result.find(r => r.name === 'A-102').available, true);
});

test('availability allows adjacent slots and ignores cancelled and rejected bookings', async (t) => {
  const { db, list } = await rooms(t);
  const time = slot(7, '10:00', '11:00');
  reservation(db, 'A-101', slot(7, '09:00', '10:00'), 'approved');
  reservation(db, 'A-101', slot(7, '11:00', '12:00'), 'approved');
  reservation(db, 'A-101', time, 'cancelled');
  reservation(db, 'A-102', time, 'rejected');
  const result = await list({ ...time, type: 'classroom' });
  assert.deepEqual(result.map(r => [r.name, r.available]), [['A-101', true], ['A-102', true]]);
});

test('schedule lists only live bookings for one room and date in start order', async (t) => {
  const { db, get } = await rooms(t);
  const time = slot(7, '10:00', '11:00');
  const late = reservation(db, 'Main Hall', slot(7, '12:00', '13:00'), 'pending');
  const early = reservation(db, 'Main Hall', time, 'approved');
  reservation(db, 'A-101', time, 'approved');
  reservation(db, 'Main Hall', slot(8, '10:00', '11:00'), 'approved');
  reservation(db, 'Main Hall', time, 'rejected');
  reservation(db, 'Main Hall', time, 'cancelled');
  const path = '/' + roomByName(db, 'Main Hall').id + '/schedule';
  const { body } = await get(path).query({ date: time.start.slice(0, 10) }).expect(200);
  assert.deepEqual(body.schedule.map(b => [b.id, b.status]), [[early.id, 'approved'], [late.id, 'pending']]);
});

test('schedule masks other users and shows the owner their own title', async (t) => {
  const { api, db, get } = await rooms(t);
  const entry = reservation(db, 'A-101', slot(7, '10:00', '11:00'), 'approved');
  const path = '/' + roomByName(db, 'A-101').id + '/schedule?date=' + entry.start.slice(0, 10);
  await get(path).expect(200, { schedule: [{ ...entry, title: 'Booked', mine: false }] });
  const owner = await loginAs(api, 'staff');
  await get(path, owner).expect(200, { schedule: [{ ...entry, mine: true }] });
});

test('admin schedule identifies the requester of a pending hall booking', async (t) => {
  const { api, db, get } = await rooms(t);
  const entry = reservation(db, 'Main Hall', slot(7, '10:00', '11:00'), 'pending', 'student');
  const path = '/' + roomByName(db, 'Main Hall').id + '/schedule';
  const admin = await loginAs(api, 'admin');
  await get(path, admin).query({ date: entry.start.slice(0, 10) }).expect(200, {
    schedule: [{ ...entry, mine: false, bookedBy: demoUser('student').name }],
  });
});

const newRoom = { name: 'C-101', building: 'Building C', capacity: 12, type: 'lab' };

async function management(t, role = 'admin') {
  const context = await rooms(t);
  const auth = bearer(await loginAs(context.api, role));
  const write = (method, path = '') => context.api[method]('/api/rooms' + path).set('Authorization', auth);
  return { ...context, write };
}

test('admin creates an active room with trimmed fields and clean equipment', async (t) => {
  const { write, get } = await management(t);
  const { body: { room } } = await write('post').send({
    ...newRoom, name: ' C-101 ', building: ' Building C ', capacity: '12', equipment: [' PC ', '', 'screen'],
  }).expect(201);
  assert.ok(Number.isInteger(room.id));
  assert.deepEqual(room, { ...newRoom, id: room.id, equipment: ['PC', 'screen'], isActive: true });
  await get('/' + room.id).expect(200, { room });
});

test('partial admin update preserves unspecified fields and replaces equipment', async (t) => {
  const { db, write, get } = await management(t);
  const path = '/' + roomByName(db, 'A-101').id;
  const { body: { room } } = await get(path).expect(200);
  const expected = { room: { ...room, capacity: 1, equipment: ['screen', 'mic'] } };
  await write('put', path).send({ capacity: 1, equipment: ' screen, , mic ' }).expect(200, expected);
  await get(path).expect(200, expected);
});

test('disabling a room hides it from search while keeping approved history', async (t) => {
  const { db, write, get, list } = await management(t);
  const entry = reservation(db, 'A-101', slot(7, '11:00', '12:00'), 'approved');
  const id = roomByName(db, 'A-101').id;
  await write('delete', '/' + id).expect(204);
  assert.ok(!(await list({})).some(room => room.id === id));
  assert.equal((await get('/' + id).expect(200)).body.room.isActive, false);
  const day = await get('/' + id + '/schedule').query({ date: entry.start.slice(0, 10) }).expect(200);
  assert.deepEqual(day.body.schedule.map(row => row.id), [entry.id]);
});

test('students cannot create, edit or disable rooms', async (t) => {
  const { db, write, list } = await management(t, 'student');
  const before = await list({});
  const path = '/' + roomByName(db, 'A-101').id;
  await write('post').send(newRoom).expect(403);
  await write('put', path).send({ capacity: 1 }).expect(403);
  await write('delete', path).expect(403);
  assert.deepEqual(await list({}), before);
});

test('duplicate creation after trimming returns 409 without replacing the room', async (t) => {
  const { write, list } = await management(t);
  const before = await list({});
  await write('post').send({ ...newRoom, name: ' A-101 ' }).expect(409, {
    error: 'A room with that name exists',
  });
  assert.deepEqual(await list({}), before);
});

test('renaming to another room name fails atomically', async (t) => {
  const { db, get, write } = await management(t);
  const path = '/' + roomByName(db, 'A-102').id;
  const before = await get(path).expect(200);
  await write('put', path).send({ name: 'A-101', capacity: 1 }).expect(409, {
    error: 'A room with that name exists',
  });
  await get(path).expect(200, before.body);
});

test('admin creation rejects missing room fields and unsupported types', async (t) => {
  const { write, db } = await management(t);
  for (const field of ['name', 'building', 'type']) {
    const input = { ...newRoom };
    delete input[field];
    await write('post').send(input).expect(400);
  }
  await write('post').send({ ...newRoom, type: 'office' }).expect(400);
  assert.equal(db.prepare('SELECT id FROM rooms WHERE name = ?').get(newRoom.name), undefined);
});

test('invalid capacity updates leave the saved room intact', async (t) => {
  const { db, get, write } = await management(t);
  const path = '/' + roomByName(db, 'A-101').id;
  const before = await get(path).expect(200);
  for (const capacity of [0, -1, 1.5, 'many']) {
    await write('put', path).send({ capacity }).expect(400, {
      error: 'Capacity must be a positive whole number',
    });
  }
  await get(path).expect(200, before.body);
});

test('unknown room IDs return 404 for lookup, update and disable', async (t) => {
  const { db, get, write } = await management(t);
  const path = '/' + db.prepare('SELECT MAX(id) + 1 AS missing FROM rooms').get().missing;
  const missing = { error: 'Room not found' };
  await get(path).expect(404, missing);
  await write('put', path).send(newRoom).expect(404, missing);
  await write('delete', path).expect(404, missing);
});

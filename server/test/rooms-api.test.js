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

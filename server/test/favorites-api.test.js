const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, roomByName } = require('./helpers');

async function setup(t) {
  const { api, db } = createTestContext();
  t.after(() => db.close());
  const token = await loginAs(api, 'student');
  const send = (method, path, as = token) => api[method](path).set('Authorization', bearer(as));
  const ids = async (as) => (await send('get', '/api/favorites', as).expect(200)).body.roomIds;
  return { api, db, send, ids };
}

test('a new user has no favorite rooms', async (t) => {
  const { ids } = await setup(t);
  assert.deepEqual(await ids(), []);
});

test('favorites need a signed-in user', async (t) => {
  const { api } = await setup(t);
  await api.get('/api/favorites').expect(401);
});

test('a saved room appears once, even when saved twice', async (t) => {
  const { db, send, ids } = await setup(t);
  const room = roomByName(db, 'A-101');
  await send('put', `/api/favorites/${room.id}`).expect(204);
  await send('put', `/api/favorites/${room.id}`).expect(204);
  assert.deepEqual(await ids(), [room.id]);
});

test('unknown and disabled rooms cannot be favorited', async (t) => {
  const { db, send, ids } = await setup(t);
  const room = roomByName(db, 'A-101');
  db.prepare('UPDATE rooms SET is_active = 0 WHERE id = ?').run(room.id);
  await send('put', `/api/favorites/${room.id}`).expect(404);
  await send('put', '/api/favorites/9999').expect(404);
  assert.deepEqual(await ids(), []);
});

test('removing a favorite works and can be repeated', async (t) => {
  const { db, send, ids } = await setup(t);
  const room = roomByName(db, 'A-101');
  await send('put', `/api/favorites/${room.id}`).expect(204);
  await send('delete', `/api/favorites/${room.id}`).expect(204);
  await send('delete', `/api/favorites/${room.id}`).expect(204);
  assert.deepEqual(await ids(), []);
});

test('each user has a separate favorites list', async (t) => {
  const { api, db, send, ids } = await setup(t);
  const admin = await loginAs(api, 'admin');
  const room = roomByName(db, 'A-101');
  await send('put', `/api/favorites/${room.id}`).expect(204);
  await send('delete', `/api/favorites/${room.id}`, admin).expect(204);
  assert.deepEqual(await ids(admin), []);
  assert.deepEqual(await ids(), [room.id]);
});

test('search results mark only the saved rooms', async (t) => {
  const { db, send } = await setup(t);
  const room = roomByName(db, 'A-101');
  await send('put', `/api/favorites/${room.id}`).expect(204);
  const { body } = await send('get', '/api/rooms').expect(200);
  assert.deepEqual(body.rooms.filter((r) => r.isFavorite).map((r) => r.name), ['A-101']);
});

test('the favorites filter combines with other filters', async (t) => {
  const { db, send } = await setup(t);
  await send('put', `/api/favorites/${roomByName(db, 'A-101').id}`).expect(204);
  const names = async (query) => (await send('get', '/api/rooms').query(query).expect(200)).body.rooms.map((r) => r.name);
  assert.deepEqual(await names({ favorites: 'true' }), ['A-101']);
  assert.deepEqual(await names({ favorites: 'true', building: 'Building B' }), []);
});

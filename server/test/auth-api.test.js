const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, bearer, demoUser } = require('./helpers');

const account = { name: 'Nile Student', email: 'new@example.test', password: 'course123' };

function registration(t) {
  const { api, db } = createTestContext();
  t.after(() => db.close());
  const register = (body) => api.post('/api/auth/register').send(body);
  return { api, db, register };
}

test('registration returns a session for the newly created user', async (t) => {
  const { api, register } = registration(t);
  const { body } = await register(account).expect(201);
  assert.ok(Number.isInteger(body.user.id));
  assert.equal(body.user.email, account.email);
  const me = await api.get('/api/auth/me').set('Authorization', bearer(body.token)).expect(200);
  assert.deepEqual(me.body.user, body.user);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, bearer, demoUser, loginAs } = require('./helpers');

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

test('self-registration always persists a student even if another role is requested', async (t) => {
  const { db, register } = registration(t);
  for (const role of ['staff', 'admin']) {
    const { body } = await register({ ...account, email: role + '@example.test', role }).expect(201);
    assert.equal(body.user.role, 'student');
    assert.equal(db.prepare('SELECT role FROM users WHERE id = ?').get(body.user.id).role, 'student');
  }
});

test('registration exposes only a token and the public profile', async (t) => {
  const { register } = registration(t);
  const { body } = await register(account).expect(201);
  assert.deepEqual(Object.keys(body).sort(), ['token', 'user']);
  assert.deepEqual(body.user, {
    id: body.user.id, name: account.name, email: account.email, role: 'student',
  });
});

test('registration trims names and stores the lowercase email', async (t) => {
  const { db, register } = registration(t);
  const { body } = await register({ ...account, name: '  Nile Student  ', email: 'New@EXAMPLE.test' }).expect(201);
  const saved = db.prepare('SELECT name, email FROM users WHERE id = ?').get(body.user.id);
  assert.deepEqual(saved, { name: account.name, email: account.email });
  assert.equal(body.user.name, saved.name);
  assert.equal(body.user.email, saved.email);
});

test('registration requires name, email and password independently', async (t) => {
  const { db, register } = registration(t);
  const count = db.prepare('SELECT COUNT(*) AS n FROM users');
  const before = count.get().n;
  for (const field of Object.keys(account)) {
    const incomplete = { ...account };
    delete incomplete[field];
    await register(incomplete).expect(400, { error: 'Name, email and password are required' });
    await register({ ...account, [field]: '' }).expect(400);
  }
  assert.equal(count.get().n, before);
});

test('registration rejects malformed emails', async (t) => {
  const { register } = registration(t);
  for (const email of ['no-at.test', '@example.test', 'x@domain', 'a b@example.test', 'a@@b.test']) {
    await register({ ...account, email }).expect(400, { error: 'Invalid email' });
  }
});

test('a five-character password is rejected without reserving the email', async (t) => {
  const { register } = registration(t);
  await register({ ...account, password: 'abc12' }).expect(400, {
    error: 'Password must be at least 6 characters',
  });
  await register(account).expect(201);
});

test('a six-character password can register and sign in', async (t) => {
  const { api, register } = registration(t);
  const credentials = { email: account.email, password: 'abc123' };
  const created = await register({ name: account.name, ...credentials }).expect(201);
  const login = await api.post('/api/auth/login').send(credentials).expect(200);
  assert.equal(login.body.user.id, created.body.user.id);
});

test('a duplicate registration cannot overwrite an existing account', async (t) => {
  const { api, register } = registration(t);
  const created = await register(account).expect(201);
  await register({ ...account, name: 'Replacement', password: 'changed123' }).expect(409, {
    error: 'An account with this email already exists',
  });
  const login = await api.post('/api/auth/login').send({
    email: account.email, password: account.password,
  }).expect(200);
  assert.deepEqual(login.body.user, created.body.user);
});

test('a case variant of a seeded email also conflicts', async (t) => {
  const { db, register } = registration(t);
  const email = demoUser('student').email;
  await register({ ...account, email: email.toUpperCase() }).expect(409);
  const matches = db.prepare('SELECT COUNT(*) AS n FROM users WHERE lower(email) = lower(?)');
  assert.equal(matches.get(email).n, 1);
});

function session(t) {
  const { api, db } = createTestContext();
  t.after(() => db.close());
  const login = (credentials) => api.post('/api/auth/login').send(credentials);
  const me = (token) => api.get('/api/auth/me').set('Authorization', bearer(token));
  return { api, db, login, me };
}

test('login returns only a usable token and the matching public profile', async (t) => {
  const { db, login, me } = session(t);
  const { email, password } = demoUser('student');
  const user = db.prepare('SELECT id, name, email, role FROM users WHERE email = ?').get(email);
  const { body } = await login({ email, password }).expect(200);
  assert.deepEqual(body, { token: body.token, user });
  await me(body.token).expect(200, { user });
});

test('login trims and lowercases the email before account lookup', async (t) => {
  const { login } = session(t);
  const { email, password } = demoUser('staff');
  const { body } = await login({ email: '  ' + email.toUpperCase() + '  ', password }).expect(200);
  assert.equal(body.user.email, email);
  assert.equal(body.user.role, 'staff');
});

test('login gives the same 401 for a wrong password and an unknown account', async (t) => {
  const { login } = session(t);
  const { email, password } = demoUser('student');
  const failure = { error: 'Wrong email or password' };
  await login({ email, password: password + 'x' }).expect(401, failure);
  await login({ email: 'unknown@example.test', password }).expect(401, failure);
});

test('login refuses incomplete credentials without issuing a session', async (t) => {
  const { login } = session(t);
  const { email, password } = demoUser('admin');
  for (const input of [{}, { email }, { password }, { email, password: '' }, { email: '', password }]) {
    await login(input).expect(401, { error: 'Wrong email or password' });
  }
});

test('me reads the current public profile even after a name change', async (t) => {
  const { api, db, me } = session(t);
  const token = await loginAs(api, 'student');
  const { email, role } = demoUser('student');
  const { id } = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  const name = 'Updated Student';
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, id);
  await me(token).expect(200, { user: { id, name, email, role } });
});

test('me returns 404 when the account was removed after login', async (t) => {
  const { api, db, me } = session(t);
  const token = await loginAs(api, 'student');
  db.prepare('DELETE FROM users WHERE email = ?').run(demoUser('student').email);
  await me(token).expect(404, { error: 'User not found' });
});

test('me requires a bearer header even for a valid token', async (t) => {
  const { api } = session(t);
  const token = await loginAs(api, 'staff');
  const failure = { error: 'Not signed in' };
  await api.get('/api/auth/me').expect(401, failure);
  await api.get('/api/auth/me').set('Authorization', token).expect(401, failure);
  await api.get('/api/auth/me').set('Authorization', 'Basic ' + token).expect(401, failure);
});

test('me rejects malformed and truncated bearer tokens', async (t) => {
  const { api, me } = session(t);
  const token = await loginAs(api, 'student');
  const failure = { error: 'Session expired, please sign in again' };
  await me('not-a-token').expect(401, failure);
  await me(token.slice(0, token.lastIndexOf('.'))).expect(401, failure);
});

test('me rejects a token with a changed signature while the original remains valid', async (t) => {
  const { api, me } = session(t);
  const token = await loginAs(api, 'admin');
  const [header, payload, signature] = token.split('.');
  const changed = (signature[0] === 'A' ? 'B' : 'A') + signature.slice(1);
  await me([header, payload, changed].join('.')).expect(401, {
    error: 'Session expired, please sign in again',
  });
  const { body } = await me(token).expect(200);
  assert.equal(body.user.email, demoUser('admin').email);
});

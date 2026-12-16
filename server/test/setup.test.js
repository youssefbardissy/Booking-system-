// Smoke tests for the test setup itself: if these fail, every other
// server test would fail for the wrong reason.

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { createTestContext, loginAs, bearer, slot } = require('./helpers');
const { validateSlot } = require('../src/services/bookingRules');

describe('test setup', () => {
  test('the app answers the health check', async () => {
    const { api } = createTestContext();
    const res = await api.get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  });

  test('unknown API routes return a JSON 404', async () => {
    const { api } = createTestContext();
    const res = await api.get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'Not found');
  });

  for (const role of ['student', 'staff', 'admin']) {
    test(`loginAs('${role}') returns a token that /api/auth/me accepts`, async () => {
      const { api } = createTestContext();
      const token = await loginAs(api, role);
      const res = await api.get('/api/auth/me').set('Authorization', bearer(token));
      assert.equal(res.status, 200);
      assert.equal(res.body.user.role, role);
    });
  }

  test('each context gets its own seeded database', () => {
    const a = createTestContext();
    const b = createTestContext();
    a.db.prepare("INSERT INTO rooms (name, building, capacity, type) VALUES ('Only-In-A', 'X', 5, 'meeting')").run();

    const count = (db) => db.prepare('SELECT COUNT(*) AS n FROM rooms').get().n;
    assert.equal(count(a.db), 9);
    assert.equal(count(b.db), 8, 'the second database still has only the 8 seeded rooms');
  });

  test('slot() produces a time the booking rules accept', () => {
    const { start, end } = slot(7, '10:00', '11:30');
    assert.equal(validateSlot(start, end), null);
  });
});

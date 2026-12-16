const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { resolveSecret, DEV_SECRET } = require('../src/middleware/auth');

describe('resolveSecret', () => {
  test('uses JWT_SECRET when it is set', () => {
    assert.equal(resolveSecret({ JWT_SECRET: 's3cret', NODE_ENV: 'production' }), 's3cret');
  });

  test('falls back to the dev secret outside production', () => {
    assert.equal(resolveSecret({}), DEV_SECRET);
    assert.equal(resolveSecret({ NODE_ENV: 'development' }), DEV_SECRET);
  });

  test('throws in production without JWT_SECRET', () => {
    assert.throws(() => resolveSecret({ NODE_ENV: 'production' }), /JWT_SECRET must be set/);
  });

  test('treats an empty JWT_SECRET as missing', () => {
    assert.throws(() => resolveSecret({ NODE_ENV: 'production', JWT_SECRET: '' }), /JWT_SECRET must be set/);
  });
});

test('why it matters: the dev secret can sign an admin token', () => {
  const forged = jwt.sign({ id: 1, role: 'admin', name: 'Anyone' }, DEV_SECRET);
  assert.equal(jwt.verify(forged, DEV_SECRET).role, 'admin');
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateReport, MAX_LENGTH } = require('../src/services/reportRules');

test('a known category with a clear description is valid', () => {
  assert.equal(validateReport({ category: 'equipment', description: 'Projector does not turn on' }), null);
});

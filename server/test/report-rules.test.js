const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateReport, MAX_LENGTH } = require('../src/services/reportRules');

test('a known category with a clear description is valid', () => {
  assert.equal(validateReport({ category: 'equipment', description: 'Projector does not turn on' }), null);
});

test('unknown or missing categories are refused', () => {
  assert.match(validateReport({ category: 'noise', description: 'Too loud here' }), /Category/);
  assert.match(validateReport({ description: 'Too loud here' }), /Category/);
});

test('descriptions must be between 5 and 500 characters after trimming', () => {
  assert.match(validateReport({ category: 'other', description: '   abc   ' }), /at least 5/);
  assert.equal(validateReport({ category: 'other', description: 'x'.repeat(MAX_LENGTH) }), null);
  assert.match(validateReport({ category: 'other', description: 'x'.repeat(MAX_LENGTH + 1) }), /under 500/);
});

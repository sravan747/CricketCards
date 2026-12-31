import assert from 'node:assert/strict';
import test from 'node:test';
import { validateParticipantNames } from '../src/utils/validation.ts';

test('accepts 2 to 4 unique trimmed names', () => {
  const result = validateParticipantNames([' Aarav ', 'Maya', 'Liam']);
  assert.equal(result.isValid, true);
  assert.equal(result.formError, null);
  assert.deepEqual(result.cleanedNames, ['Aarav', 'Maya', 'Liam']);
});

test('rejects fewer than 2 players', () => {
  const result = validateParticipantNames(['Solo']);
  assert.equal(result.isValid, false);
  assert.ok(result.formError);
});

test('rejects more than 4 players', () => {
  const result = validateParticipantNames(['A', 'B', 'C', 'D', 'E']);
  assert.equal(result.isValid, false);
  assert.ok(result.formError);
});

test('rejects blank names', () => {
  const result = validateParticipantNames(['Aarav', '   ']);
  assert.equal(result.isValid, false);
  assert.ok(result.fieldErrors[1]);
});

test('rejects case-insensitive duplicate names', () => {
  const result = validateParticipantNames(['Maya', 'maya']);
  assert.equal(result.isValid, false);
  assert.ok(result.fieldErrors[0]);
  assert.ok(result.fieldErrors[1]);
});

test('rejects names exceeding 24 characters', () => {
  const result = validateParticipantNames(['A'.repeat(25), 'Maya']);
  assert.equal(result.isValid, false);
  assert.ok(result.fieldErrors[0]);
});

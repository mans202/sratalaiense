import test from 'node:test';
import assert from 'node:assert/strict';
import { canSaveCollectiveReport, validateMatchStatusTransition } from '../lib/match-workflow';

test('completed matches cannot silently return to a non-completed state', () => {
  for (const next of ['SCHEDULED', 'POSTPONED', 'CANCELLED'] as const) {
    assert.ok(validateMatchStatusTransition('COMPLETED', next));
  }
  assert.equal(validateMatchStatusTransition('COMPLETED', 'COMPLETED'), null);
});

test('unfinished matches may progress to completed', () => {
  assert.equal(validateMatchStatusTransition('SCHEDULED', 'COMPLETED'), null);
  assert.equal(validateMatchStatusTransition('POSTPONED', 'COMPLETED'), null);
});

test('collective report is only available after match completion', () => {
  assert.equal(canSaveCollectiveReport('COMPLETED'), true);
  assert.equal(canSaveCollectiveReport('SCHEDULED'), false);
  assert.equal(canSaveCollectiveReport('POSTPONED'), false);
  assert.equal(canSaveCollectiveReport('CANCELLED'), false);
});

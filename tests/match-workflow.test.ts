import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMatchStatusTransition } from '../lib/match-workflow';

test('completed matches cannot return to a non-completed state through generic updates', () => {
  for (const next of ['SCHEDULED', 'POSTPONED', 'CANCELLED'] as const) {
    assert.match(validateMatchStatusTransition('COMPLETED', next) ?? '', /concluído/);
  }
  assert.equal(validateMatchStatusTransition('COMPLETED', 'COMPLETED'), null);
});

test('unfinished matches may progress to completed', () => {
  assert.equal(validateMatchStatusTransition('SCHEDULED', 'COMPLETED'), null);
  assert.equal(validateMatchStatusTransition('POSTPONED', 'COMPLETED'), null);
  assert.equal(validateMatchStatusTransition('CANCELLED', 'COMPLETED'), null);
});

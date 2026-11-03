import test from 'node:test';
import assert from 'node:assert/strict';
import { familyEvaluationFilter } from '../lib/family-evaluation-policy';

test('family evaluation view only includes published, non-deleted records', () => {
  assert.deepEqual(familyEvaluationFilter('club-1'), {
    status: 'PUBLISHED',
    deletedAt: null,
    clubId: 'club-1',
  });
});

test('global administrative scope does not add a club filter', () => {
  assert.deepEqual(familyEvaluationFilter(null), {
    status: 'PUBLISHED',
    deletedAt: null,
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { coachAthleteMembershipScope } from '../lib/coach-athlete-scope';

test('coach athlete list is scoped through an athlete membership to an assigned team', () => {
  assert.deepEqual(coachAthleteMembershipScope('coach-renato'), {
    memberships: {
      some: {
        team: {
          coaches: {
            some: { userId: 'coach-renato' },
          },
        },
      },
    },
  });
});

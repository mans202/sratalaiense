import test from 'node:test';
import assert from 'node:assert/strict';
import { canManagePostMatchAnalysis, matchBelongsToClub } from '../lib/match-access-policy';

test('collective post-match analysis is restricted to global admins and technical staff', () => {
  for (const role of ['SUPER_ADMIN', 'COORDINATOR', 'COACH']) assert.equal(canManagePostMatchAnalysis(role), true, role);
  for (const role of ['CLUB_MANAGER', 'ADMIN', 'ADMINISTRATIVE', 'GUARDIAN', 'UNKNOWN']) assert.equal(canManagePostMatchAnalysis(role), false, role);
});

test('club scope rejects foreign and unassigned legacy records for club users', () => {
  assert.equal(matchBelongsToClub('club-a', 'club-a'), true);
  assert.equal(matchBelongsToClub('club-b', 'club-a'), false);
  assert.equal(matchBelongsToClub(null, 'club-a'), false);
  assert.equal(matchBelongsToClub('club-b', null), true);
});

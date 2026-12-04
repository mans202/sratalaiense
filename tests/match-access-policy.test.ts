import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canManagePostMatchAnalysis, matchBelongsToClub } from '../lib/match-access-policy';

const matchesApi = readFileSync('app/api/matches/route.ts', 'utf8');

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

test('matches API applies the same technical-role policy to report reads and writes', () => {
  assert.match(matchesApi, /canViewCollectiveReport=canManagePostMatchAnalysis\(role\)/);
  assert.match(matchesApi, /if\(!canManagePostMatchAnalysis\(reportRole\)\)/);
  assert.doesNotMatch(matchesApi, /canViewCollectiveReport=\['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','COACH'\]/);
});

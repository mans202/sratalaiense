import assert from 'node:assert/strict';
import test from 'node:test';
import { canCallUpFromAnotherTeam, canCoachAccessSourceTeam, canManageAthleteStatus, canReopenEvaluation } from '../lib/v055-policies';

const base = {
  role: 'COACH' as const,
  matchTeamId: 'infantis',
  sourceTeamId: 'iniciados',
  matchClubId: 'club-a',
  sourceTeamClubId: 'club-a',
  athleteClubId: 'club-a',
  athleteActive: true,
  hasSourceMembership: true,
};

test('coach and coordinator may call up active athletes from another team in the same club', () => {
  assert.equal(canCallUpFromAnotherTeam(base), true);
  assert.equal(canCallUpFromAnotherTeam({ ...base, role: 'COORDINATOR' }), true);
});

test('other roles cannot call up athletes from another team', () => {
  for (const role of ['ADMIN', 'CLUB_MANAGER', 'ADMINISTRATIVE', 'GUARDIAN', 'SUPER_ADMIN'] as const) {
    assert.equal(canCallUpFromAnotherTeam({ ...base, role }), false);
  }
});

test('cross-team call-up rejects inactive athletes and missing source membership', () => {
  assert.equal(canCallUpFromAnotherTeam({ ...base, athleteActive: false }), false);
  assert.equal(canCallUpFromAnotherTeam({ ...base, hasSourceMembership: false }), false);
});

test('cross-team call-up rejects every cross-club combination', () => {
  assert.equal(canCallUpFromAnotherTeam({ ...base, sourceTeamClubId: 'club-b' }), false);
  assert.equal(canCallUpFromAnotherTeam({ ...base, athleteClubId: 'club-b' }), false);
  assert.equal(canCallUpFromAnotherTeam({ ...base, matchClubId: null, sourceTeamClubId: null, athleteClubId: null }), false);
});

test('same-team call-up keeps existing role behavior but still requires active athlete and membership', () => {
  assert.equal(canCallUpFromAnotherTeam({ ...base, role: 'ADMIN', sourceTeamId: 'infantis' }), true);
  assert.equal(canCallUpFromAnotherTeam({ ...base, sourceTeamId: 'infantis', athleteActive: false }), false);
  assert.equal(canCallUpFromAnotherTeam({ ...base, sourceTeamId: 'infantis', hasSourceMembership: false }), false);
});

test('author, coordinator or SUPER_ADMIN may reopen a published evaluation', () => {
  assert.equal(canReopenEvaluation('coach-a', 'coach-a', 'COACH'), true);
  assert.equal(canReopenEvaluation('coord-a', 'coach-a', 'COORDINATOR'), true);
  assert.equal(canReopenEvaluation('global-admin', 'coach-a', 'SUPER_ADMIN'), true);
  assert.equal(canReopenEvaluation('admin-a', 'coach-a', 'ADMIN'), false);
  assert.equal(canReopenEvaluation('manager-a', 'coach-a', 'CLUB_MANAGER'), false);
  assert.equal(canReopenEvaluation('coach-b', 'coach-a', 'COACH'), false);
});

test('SUPER_ADMIN, CLUB_MANAGER, ADMIN and COORDINATOR can change athlete status; COACH only for assigned teams', () => {
  for (const role of ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR'] as const) {
    assert.equal(canManageAthleteStatus(role, false), true);
  }
  assert.equal(canManageAthleteStatus('COACH', true), true);
  assert.equal(canManageAthleteStatus('COACH', false), false);
  assert.equal(canManageAthleteStatus('ADMINISTRATIVE', true), false);
  assert.equal(canManageAthleteStatus('GUARDIAN', true), false);
});

// CLUB_MANAGER is intentionally included by the approved v0.55 option B.

test('coach cross-team call-up requires assignment to destination team, not source team', () => {
  assert.equal(canCoachAccessSourceTeam('COACH', 'infantis', 'iniciados', ['infantis']), true);
  assert.equal(canCoachAccessSourceTeam('COACH', 'infantis', 'tranquinas', ['infantis']), true);
  assert.equal(canCoachAccessSourceTeam('COACH', 'infantis', 'iniciados', ['iniciados']), false);
  assert.equal(canCoachAccessSourceTeam('COACH', 'infantis', 'infantis', []), true);
  assert.equal(canCoachAccessSourceTeam('COORDINATOR', 'infantis', 'tranquinas', []), true);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTIONS, AREAS, coachTeamScopedDeletePermission, defaultPermission, effectivePermission } from '../lib/club-permissions';

test('coordinator has the expected club-management and technical permissions', () => {
  assert.equal(defaultPermission('COORDINATOR', 'USERS', 'VIEW'), true);
  assert.equal(defaultPermission('COORDINATOR', 'USERS', 'CREATE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'USERS', 'MANAGE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'ATHLETES', 'UPDATE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'TEAMS', 'UPDATE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'PLANNING', 'MANAGE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'TRAINING', 'DELETE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'EVALUATIONS', 'PUBLISH'), true);
});

test('coach can perform day-to-day work without receiving club administration', () => {
  assert.equal(defaultPermission('COACH', 'ATHLETES', 'VIEW'), true);
  assert.equal(defaultPermission('COACH', 'ATHLETES', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'ATHLETES', 'UPDATE'), true);
  assert.equal(defaultPermission('COACH', 'TRAINING', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'MATCHES', 'UPDATE'), true);
  assert.equal(defaultPermission('COACH', 'MATCHES', 'DELETE'), false);
  assert.equal(defaultPermission('COACH', 'TRAINING', 'DELETE'), false);
  assert.equal(defaultPermission('COACH', 'PLANNING', 'DELETE'), false);
  assert.equal(defaultPermission('COACH', 'EVALUATIONS', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'FINANCE', 'VIEW'), false);
  assert.equal(defaultPermission('COACH', 'USERS', 'MANAGE'), false);
  assert.equal(defaultPermission('COACH', 'TEAMS', 'DELETE'), false);
});

test('coach deletion is available only for assigned-team resources and respects explicit denial', () => {
  assert.equal(coachTeamScopedDeletePermission('COACH', 'MATCHES', 'DELETE', 'team-a'), true);
  assert.equal(coachTeamScopedDeletePermission('COACH', 'TRAINING', 'DELETE', 'team-a'), true);
  assert.equal(coachTeamScopedDeletePermission('COACH', 'PLANNING', 'DELETE', 'team-a'), true);
  assert.equal(coachTeamScopedDeletePermission('COACH', 'MATCHES', 'DELETE'), false);
  assert.equal(coachTeamScopedDeletePermission('COACH', 'MATCHES', 'DELETE', 'team-a', false), false);
  assert.equal(coachTeamScopedDeletePermission('COACH', 'MATCHES', 'DELETE', 'team-a', true), true);
  assert.equal(coachTeamScopedDeletePermission('COACH', 'EVALUATIONS', 'DELETE', 'team-a'), null);
  assert.equal(coachTeamScopedDeletePermission('GUARDIAN', 'MATCHES', 'DELETE', 'team-a'), null);
});

test('finance defaults separate staff finance operations from guardian receipt submission', () => {
  assert.equal(defaultPermission('CLUB_MANAGER', 'FINANCE', 'CREATE'), true);
  assert.equal(defaultPermission('ADMIN', 'FINANCE', 'VALIDATE'), true);
  assert.equal(defaultPermission('ADMINISTRATIVE', 'FINANCE', 'VIEW'), true);
  assert.equal(defaultPermission('COORDINATOR', 'FINANCE', 'CREATE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'FINANCE', 'VIEW'), true);
  assert.equal(defaultPermission('COORDINATOR', 'FINANCE', 'VALIDATE'), true);
  assert.equal(defaultPermission('COACH', 'FINANCE', 'VIEW'), false);
  assert.equal(defaultPermission('GUARDIAN', 'FINANCE', 'VIEW'), true);
  assert.equal(defaultPermission('GUARDIAN', 'FINANCE', 'CREATE'), true);
  assert.equal(defaultPermission('GUARDIAN', 'FINANCE', 'VALIDATE'), false);
});

test('administrative can view evaluations without coordinator write or publish privileges', () => {
  assert.equal(defaultPermission('ADMINISTRATIVE', 'ATHLETES', 'VIEW'), true);
  assert.equal(defaultPermission('ADMINISTRATIVE', 'EVALUATIONS', 'VIEW'), true);
  assert.equal(defaultPermission('ADMINISTRATIVE', 'EVALUATIONS', 'CREATE'), false);
  assert.equal(defaultPermission('ADMINISTRATIVE', 'EVALUATIONS', 'UPDATE'), false);
  assert.equal(defaultPermission('ADMINISTRATIVE', 'EVALUATIONS', 'PUBLISH'), false);
});

test('competition management reuses match permissions and excludes guardians', () => {
  assert.equal(defaultPermission('COACH', 'MATCHES', 'VIEW'), true);
  assert.equal(defaultPermission('COACH', 'MATCHES', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'MATCHES', 'UPDATE'), true);
  assert.equal(defaultPermission('COACH', 'MATCHES', 'DELETE'), false);
  assert.equal(defaultPermission('GUARDIAN', 'MATCHES', 'VIEW'), false);
  assert.equal(defaultPermission('GUARDIAN', 'MATCHES', 'CREATE'), false);
});


test('athlete match history requires a matching authenticated session and scopes coaches to assigned teams', () => {
  const source = readFileSync('app/api/athlete-history/route.ts', 'utf8');
  assert.match(source, /if\s*\(!session\s*\|\|\s*session\.user\.id\s*!==\s*user\.id\)/);
  assert.match(source, /const coachTeamIds = role === 'COACH'/);
  assert.match(source, /m\.team\.coaches\.some\(c => c\.userId === user\.id\)/);
  assert.match(source, /teamId: \{ in: coachTeamIds \}/);
});

test('coach athlete administration list is restricted to assigned team memberships', () => {
  const source = readFileSync('app/api/admin/athletes/route.ts', 'utf8');
  assert.match(source, /scope\.role==='COACH'\?\{memberships:\{some:\{team:\{coaches:\{some:\{userId:scope\.userId!\}\}\}\}\}\}/);
  assert.match(source, /const scopedInclude=scope\.role==='COACH'/);
  assert.match(source, /include:scopedInclude/);
  assert.match(source, /const updateInclude=scope\.role==='COACH'/);
  assert.match(source, /include:updateInclude/);
});

test('Guardian permission overrides can restrict defaults but cannot elevate the family role', () => {
  for (const area of AREAS) {
    for (const action of ACTIONS) {
      const baseline = defaultPermission('GUARDIAN', area, action);
      assert.equal(effectivePermission('GUARDIAN', area, action, true), baseline, area + ':' + action);
      assert.equal(effectivePermission('GUARDIAN', area, action, false), false, area + ':' + action);
    }
  }
  assert.equal(effectivePermission('GUARDIAN', 'ATHLETES', 'VIEW'), true);
  assert.equal(effectivePermission('GUARDIAN', 'FINANCE', 'CREATE'), true);
  assert.equal(effectivePermission('GUARDIAN', 'USERS', 'MANAGE', true), false);
  assert.equal(effectivePermission('GUARDIAN', 'PLANNING', 'VIEW', true), false);
});

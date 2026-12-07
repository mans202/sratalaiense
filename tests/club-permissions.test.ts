import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTIONS, AREAS, ROLES, defaultPermission, effectivePermission } from '../lib/club-permissions';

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
  assert.equal(defaultPermission('COACH', 'TRAINING', 'DELETE'), true);
  assert.equal(defaultPermission('COACH', 'PLANNING', 'DELETE'), true);
  assert.equal(defaultPermission('COACH', 'EVALUATIONS', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'FINANCE', 'VIEW'), false);
  assert.equal(defaultPermission('COACH', 'USERS', 'MANAGE'), false);
  assert.equal(defaultPermission('COACH', 'TEAMS', 'DELETE'), false);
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

test('complete role-area-action matrix matches the documented club policy', () => {
  const expected: Partial<Record<(typeof AREAS)[number], Partial<Record<(typeof ACTIONS)[number], readonly string[]>>>> = {
    CLUB_SETTINGS: { VIEW: ['CLUB_MANAGER'], UPDATE: ['CLUB_MANAGER'], MANAGE: ['CLUB_MANAGER'] },
    USERS: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
    },
    ATHLETES: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
    },
    TEAMS: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
    },
    PLANNING: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
    },
    TRAINING: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
    },
    MATCHES: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
    },
    EVALUATIONS: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      PUBLISH: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
    },
    COMMUNICATIONS: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      PUBLISH: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
    },
    FINANCE: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','GUARDIAN'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','GUARDIAN'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      VALIDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'],
      DELETE: ['CLUB_MANAGER','ADMIN'],
      MANAGE: ['CLUB_MANAGER','ADMIN'],
    },
    FAMILY: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
    },
    TECHNICAL_COORDINATION: {
      VIEW: ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'],
      CREATE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      UPDATE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      DELETE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
      MANAGE: ['CLUB_MANAGER','ADMIN','COORDINATOR'],
    },
  };
  for (const area of AREAS) {
    for (const action of ACTIONS) {
      const allowed = expected[area]?.[action] ?? [];
      for (const role of ROLES) {
        assert.equal(defaultPermission(role, area, action), allowed.includes(role), role + ':' + area + ':' + action);
      }
    }
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIONS,
  AREAS,
  ROLES,
  defaultPermission,
  effectivePermission,
  type Action,
  type Area,
  type MemberRole,
} from '../lib/club-permissions';

const allowed: Record<MemberRole, Partial<Record<Area, readonly Action[]>>> = {
  CLUB_MANAGER: {
    CLUB_SETTINGS: ['VIEW', 'UPDATE', 'MANAGE'],
    USERS: ['VIEW', 'CREATE', 'UPDATE', 'MANAGE'],
    ATHLETES: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TEAMS: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    PLANNING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TRAINING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    MATCHES: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    EVALUATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH', 'DELETE', 'MANAGE'],
    COMMUNICATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH', 'DELETE', 'MANAGE'],
    FINANCE: ['VIEW', 'CREATE', 'UPDATE', 'VALIDATE', 'DELETE', 'MANAGE'],
    FAMILY: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TECHNICAL_COORDINATION: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
  },
  ADMIN: {
    USERS: ['VIEW', 'CREATE', 'UPDATE', 'MANAGE'],
    ATHLETES: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TEAMS: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    PLANNING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TRAINING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    MATCHES: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    EVALUATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH', 'DELETE', 'MANAGE'],
    COMMUNICATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH', 'DELETE', 'MANAGE'],
    FINANCE: ['VIEW', 'CREATE', 'UPDATE', 'VALIDATE', 'DELETE', 'MANAGE'],
    FAMILY: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TECHNICAL_COORDINATION: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
  },
  COORDINATOR: {
    USERS: ['VIEW', 'CREATE', 'UPDATE', 'MANAGE'],
    ATHLETES: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TEAMS: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    PLANNING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TRAINING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    MATCHES: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    EVALUATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH', 'DELETE', 'MANAGE'],
    COMMUNICATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH', 'DELETE', 'MANAGE'],
    FINANCE: ['VIEW', 'CREATE', 'UPDATE', 'VALIDATE'],
    FAMILY: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TECHNICAL_COORDINATION: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
  },
  ADMINISTRATIVE: {
    USERS: ['VIEW', 'UPDATE', 'MANAGE'],
    ATHLETES: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TEAMS: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    PLANNING: ['VIEW'],
    TRAINING: ['VIEW'],
    MATCHES: ['VIEW'],
    EVALUATIONS: ['VIEW'],
    COMMUNICATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH', 'DELETE', 'MANAGE'],
    FINANCE: ['VIEW', 'CREATE', 'UPDATE', 'VALIDATE'],
    FAMILY: ['VIEW'],
  },
  COACH: {
    ATHLETES: ['VIEW', 'CREATE', 'UPDATE'],
    TEAMS: ['VIEW', 'CREATE'],
    PLANNING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    TRAINING: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'MANAGE'],
    MATCHES: ['VIEW', 'CREATE', 'UPDATE', 'MANAGE'],
    EVALUATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH'],
    COMMUNICATIONS: ['VIEW', 'CREATE', 'UPDATE', 'PUBLISH'],
    FAMILY: ['VIEW'],
    TECHNICAL_COORDINATION: ['VIEW'],
  },
  GUARDIAN: {
    ATHLETES: ['VIEW'],
    TEAMS: ['VIEW'],
    TRAINING: ['VIEW'],
    COMMUNICATIONS: ['VIEW'],
    FINANCE: ['VIEW', 'CREATE'],
    FAMILY: ['VIEW'],
  },
};

test('default permissions match the complete role × area × action matrix', () => {
  for (const role of ROLES) {
    for (const area of AREAS) {
      for (const action of ACTIONS) {
        const expected = allowed[role][area]?.includes(action) ?? false;
        assert.equal(
          defaultPermission(role, area, action),
          expected,
          `${role}.${area}.${action}`,
        );
      }
    }
  }
});

test('permission overrides cannot remove coach operational autonomy or elevate guardians', () => {
  assert.equal(effectivePermission('COACH', 'PLANNING', 'DELETE', false), true);
  assert.equal(effectivePermission('COACH', 'TRAINING', 'CREATE', false), true);
  assert.equal(effectivePermission('COACH', 'MATCHES', 'UPDATE', false), true);
  assert.equal(effectivePermission('GUARDIAN', 'FINANCE', 'DELETE', true), false);
  assert.equal(effectivePermission('GUARDIAN', 'FINANCE', 'CREATE', false), false);
});

test('ADMINISTRATIVE team deletion baseline and explicit override are deterministic', () => {
  assert.equal(defaultPermission('ADMINISTRATIVE', 'TEAMS', 'DELETE'), true);
  assert.equal(effectivePermission('ADMINISTRATIVE', 'TEAMS', 'DELETE', false), false);
  assert.equal(effectivePermission('ADMINISTRATIVE', 'TEAMS', 'DELETE', true), true);
});

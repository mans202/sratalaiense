import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessSportsAdministration, SPORTS_ADMIN_ROLES } from '../lib/sports-admin-access';

test('all intended sports staff roles can access sports administration', () => {
  for (const role of SPORTS_ADMIN_ROLES) assert.equal(canAccessSportsAdministration(role), true, role);
});

test('guardian, unknown and anonymous roles cannot access sports administration', () => {
  for (const role of ['GUARDIAN', 'UNKNOWN', '', null, undefined]) {
    assert.equal(canAccessSportsAdministration(role), false, String(role));
  }
});

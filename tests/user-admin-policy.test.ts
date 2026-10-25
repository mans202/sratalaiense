import test from 'node:test';
import assert from 'node:assert/strict';
import { canAssignRole, canManageUser, mayChangeOwnAccess } from '../lib/user-admin-policy';

test('coordinator cannot grant or manage administrator', () => {
  assert.equal(canAssignRole('COORDINATOR', 'ADMIN'), false);
  assert.equal(canManageUser('COORDINATOR', 'ADMIN'), false);
  assert.equal(canManageUser('COORDINATOR', 'GUARDIAN'), true);
});
test('administrator can manage roles but cannot revoke own access', () => {
  assert.equal(canAssignRole('ADMIN', 'ADMIN'), true);
  assert.equal(canManageUser('ADMIN', 'ADMIN'), true);
  assert.equal(mayChangeOwnAccess('a', 'a', { isActive: false }, 'ADMIN'), false);
  assert.equal(mayChangeOwnAccess('a', 'a', { role: 'COACH' }, 'ADMIN'), false);
  assert.equal(mayChangeOwnAccess('a', 'b', { isActive: false }, 'ADMIN'), true);
});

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

test('club manager can create and manage local roles without granting global or club manager access', () => {
  for (const role of ['ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'] as const) {
    assert.equal(canAssignRole('CLUB_MANAGER', role), true);
    assert.equal(canManageUser('CLUB_MANAGER', role), true);
  }
  assert.equal(canAssignRole('CLUB_MANAGER','SUPER_ADMIN'), false);
  assert.equal(canAssignRole('CLUB_MANAGER','CLUB_MANAGER'), false);
  assert.equal(canManageUser('CLUB_MANAGER','SUPER_ADMIN'), false);
  assert.equal(canManageUser('CLUB_MANAGER','CLUB_MANAGER'), false);
});

test('protected global admin account can only be managed by its owner or another global admin', async () => {
  const { mayManageProtectedGlobalAdmin } = await import('../lib/user-admin-policy');
  assert.equal(mayManageProtectedGlobalAdmin('staff','owner','ADMIN','mans202+sra@gmail.com'), false);
  assert.equal(mayManageProtectedGlobalAdmin('owner','owner','SUPER_ADMIN','mans202+sra@gmail.com'), true);
  assert.equal(mayManageProtectedGlobalAdmin('other-global','owner','SUPER_ADMIN','mans202+sra@gmail.com'), true);
  assert.equal(mayManageProtectedGlobalAdmin('staff','other','ADMIN','ordinary@example.invalid'), true);
});
test('global admin can assign the global administrator role', () => {
  assert.equal(canAssignRole('SUPER_ADMIN','SUPER_ADMIN'), true);
});

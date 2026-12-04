import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveClubMembership, sameClub, canManageClubFinance, membershipRoleMatchesUser } from '../lib/tenant-policy';
const memberships = [
  { userId: 'user-1', clubId: 'club-a', role: 'ADMIN' as const, isActive: true },
  { userId: 'user-1', clubId: 'club-b', role: 'GUARDIAN' as const, isActive: true },
  { userId: 'user-2', clubId: 'club-b', role: 'COACH' as const, isActive: false },
];
test('tenant scope denies forged club and inactive membership', () => {
  assert.equal(resolveClubMembership('user-1', 'club-c', memberships), null);
  assert.equal(resolveClubMembership('user-2', 'club-b', memberships), null);
  assert.equal(resolveClubMembership('user-1', '', memberships), null);
});
test('scope only resolves a unique active association', () => {
  const admin = resolveClubMembership('user-1', 'club-a', [memberships[0]]);
  const guardian = resolveClubMembership('user-1', 'club-b', memberships);
  assert.equal(canManageClubFinance(admin), true);
  assert.equal(guardian, null);
  assert.equal(canManageClubFinance(guardian), false);
  assert.equal(sameClub(admin, 'club-a', 'club-a'), true);
  assert.equal(sameClub(admin, 'club-a', 'club-b'), false);
  assert.equal(sameClub(guardian, 'club-a'), false);
  assert.equal(sameClub(null, 'club-a'), false);
  assert.equal(sameClub(admin, null), false);
});
test('historical inactive memberships do not invalidate one active club association', () => {
  const active = { userId: 'user-3', clubId: 'club-a', role: 'COACH' as const, isActive: true };
  const historical = { userId: 'user-3', clubId: 'club-b', role: 'COACH' as const, isActive: false };
  assert.deepEqual(resolveClubMembership('user-3', 'club-a', [active, historical]), active);
  assert.equal(resolveClubMembership('user-3', 'club-b', [active, historical]), null);
});

test('session role must match the single active club membership role', () => {
  assert.equal(membershipRoleMatchesUser('GUARDIAN', 'GUARDIAN'), true);
  assert.equal(membershipRoleMatchesUser('COACH', 'COACH'), true);
  assert.equal(membershipRoleMatchesUser('GUARDIAN', 'COACH'), false);
  assert.equal(membershipRoleMatchesUser('ADMIN', 'CLUB_MANAGER'), false);
});

import type { Role } from './permissions';

export type ClubMembershipScope = Readonly<{ clubId: string; userId: string; role: Role; isActive: boolean }>;

/** Account and tenant roles must agree; mismatches fail closed. */
export function membershipRoleMatchesUser(userRole: Role, membershipRole: Role): boolean {
  return userRole === membershipRole;
}

/** Fail closed: never use a caller-supplied club ID as authorization. */
export function resolveClubMembership(userId: string, requestedClubId: string, memberships: readonly ClubMembershipScope[]): ClubMembershipScope | null {
  if (!userId || !requestedClubId) return null;
  // Historical inactive memberships do not count as current tenant associations.
  const own = memberships.filter(m => m.userId === userId && m.isActive);
  if (own.length !== 1) return null;
  const member = own[0];
  return member.clubId === requestedClubId && member.role !== 'SUPER_ADMIN' ? member : null;
}

/** Both parent and child records must belong to the resolved tenant. */
export function sameClub(scope: ClubMembershipScope | null, ...resourceClubIds: (string | null | undefined)[]): boolean {
  return !!scope && resourceClubIds.length > 0 && resourceClubIds.every(id => !!id && id === scope.clubId);
}

export function canManageClubFinance(scope: ClubMembershipScope | null): boolean {
  return !!scope && ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'].includes(scope.role);
}

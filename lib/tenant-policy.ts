import type { Role } from './permissions';

export type ClubMembershipScope = Readonly<{ clubId: string; userId: string; role: Role; isActive: boolean }>;

/** Fail closed: never use a caller-supplied club ID as authorization. */
export function resolveClubMembership(userId: string, requestedClubId: string, memberships: readonly ClubMembershipScope[]): ClubMembershipScope | null {
  if (!userId || !requestedClubId) return null;
  return memberships.find(m => m.userId === userId && m.clubId === requestedClubId && m.isActive && m.role !== 'SUPER_ADMIN') ?? null;
}

/** Both parent and child records must belong to the resolved tenant. */
export function sameClub(scope: ClubMembershipScope | null, ...resourceClubIds: (string | null | undefined)[]): boolean {
  return !!scope && resourceClubIds.length > 0 && resourceClubIds.every(id => !!id && id === scope.clubId);
}

export function canManageClubFinance(scope: ClubMembershipScope | null): boolean {
  return !!scope && ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'].includes(scope.role);
}
